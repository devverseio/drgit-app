import { createOpenAI } from '@ai-sdk/openai';
import { generateObject } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { openAiModels } from '~common/consts';
import { DrGitHubConfig, FileItem, OpenAiModel, Report, TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
import { GenerateAiReportError } from '~errors';
import { calculateTpm, estimateTokenCount, generateMarkdown, getPullRequestFilesContent } from '~helpers';
import { CommentService, ConfigService, TemplateService } from '~services';
import { apiKeyMissingCommentTemplate, skipCommentTemplate } from '~templates';

export class OverallReviewHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService
  ) {}

  async handle(context: Context): Promise<void> {
    try {
      const [apiKey, drGitHubConfig] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      if (!apiKey) {
        return this.createApiKeyMissingComment(context);
      }

      if (this.shouldSkipProcessing(drGitHubConfig, context)) {
        // TODO Skip creating a comment if the branch is skipped, it's not required
        return this.commentService.createComment(context, this.makeSkipComment(context));
      }

      const fileContents = await getPullRequestFilesContent(context);

      const report = await this.generateReport(fileContents, apiKey, drGitHubConfig);

      const markdown = generateMarkdown(report);

      await this.commentService.createComment(context, markdown);
    } catch (error) {
      this.handleError(error, context);
    }
  }

  private async createApiKeyMissingComment(context: Context): Promise<void> {
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAi.apiKeyName };

    await this.commentService.createComment(
      context,
      this.templateService.render(apiKeyMissingCommentTemplate, replacement)
    );
  }

  private shouldSkipProcessing(drGitHubConfig: DrGitHubConfig, context: Context<'pull_request'>): boolean {
    const { labels } = context.payload.pull_request;
    const drGitHubLabelExists = labels.some((label) => {
      return label.name === appConfig.github.labelName;
    });

    const isBranchSkipping = this.shouldSkipOnBranches(drGitHubConfig, context);
    const isLabelSkipping = drGitHubConfig.run === 'labels' && !drGitHubLabelExists;

    return isBranchSkipping || isLabelSkipping;
  }

  private shouldSkipOnBranches(drGitHubConfig: DrGitHubConfig, context: Context<'pull_request'>): boolean {
    return (
      drGitHubConfig.run === 'branches' &&
      !!drGitHubConfig.branches?.length &&
      !drGitHubConfig.branches.some((branch) => {
        return new RegExp(branch).test(context.payload.pull_request.head.ref);
      })
    );
  }

  private generateReport(data: FileItem[], apiKey: string, drGitHubConfig: DrGitHubConfig): Promise<Report[]> {
    const tpm = calculateTpm(data);

    return this.generateAiReport(data, tpm, apiKey, drGitHubConfig.openAiModel, drGitHubConfig.conventions);
  }

  private async generateAiReport(
    contents: FileItem[],
    projectTpm: number,
    apiKey: string,
    model?: OpenAiModel,
    conventions?: string
  ): Promise<Report[]> {
    try {
      let tpmLength = 0;

      const openAi = createOpenAI({ apiKey, compatibility: 'strict' });
      const reportPromises: Promise<Report>[] = contents
        .filter((file) => {
          return !file.name.match(/\.(png|jpeg|ico)$/i);
        }) // Filter out non-code files
        .map(async (file) => {
          const contentTpm = estimateTokenCount(file.content ?? '');
          tpmLength += contentTpm;

          // Check if the file exceeds token limits
          if (contentTpm > appConfig.openAi.maxTpm) {
            return this.makeSkippedLargeFileReport(file);
          }

          // Rate limit logic
          if (projectTpm > appConfig.openAi.maxTpm && tpmLength > appConfig.openAi.maxTpm - 2000) {
            tpmLength = 0;
            await new Promise((resolve) => {
              return setTimeout(resolve, 1000);
            }); // Artificial rate limit management
          }

          try {
            const isModelValid = !!model && openAiModels.includes(model);
            const result = await generateObject({
              model: openAi(isModelValid ? model : appConfig.openAi.modelName.split(' ')[0]),
              system: conventions?.length
                ? `This is a code review system that reviews code quality and provides suggestions to improve code quality and fix bugs or issues and also check the following conventions strictly: \n${conventions}`
                : 'This is a code review system that reviews code quality and provides suggestions to improve code quality and fix bugs or issues.',
              prompt: `Filename: ${file.name}\nPath: ${file.path}\nContent:\n${file.content}`,
              schema: z.object({
                filename: z.string().describe('The name of the file'),
                path: z.string().describe('The path of the file'),
                quality: z.number().describe('The quality of the file in a scale of 1-10'),
                issues: z.number().describe('The number of bugs in the file'),
                issueTypes: z
                  .array(z.string())
                  .describe(
                    "The types of issues: 'critical' | 'ui' | 'security' | 'linting' | 'deprecated apis' | 'minor'"
                  ),
                suggestions: z
                  .string()
                  .describe(
                    'Suggestions to improve code quality and fix the issues according to the issues to that respective file and provide codes to fix the issues if needed.'
                  )
              })
            });

            return result.object;
          } catch {
            return this.makeSkippedLargeFileReport(file);
          }
        });

      const report = await Promise.all(reportPromises);

      return report;
    } catch (error: any) {
      throw new GenerateAiReportError(`Failed to generate AI report. ${error.message}`);
    }
  }

  private makeSkippedLargeFileReport(file: FileItem): Report {
    return {
      filename: file.name,
      path: file.path,
      quality: 0,
      issues: -1,
      issueTypes: ['skipped'],
      suggestions:
        'The file is too large to process. Please split the file into smaller files or increase your api key limit'
    };
  }

  private makeSkipComment(context: Context<'pull_request'>): string {
    const replacement: TemplateReplacement = {
      branchName: context.payload.pull_request.head.ref,
      drGitHubConfigFileName: appConfig.github.configFileName,
      drGitHubLabelName: appConfig.github.labelName
    };

    return this.templateService.render(skipCommentTemplate, replacement);
  }

  private async handleError(error: unknown, context: Context): Promise<void> {
    if (error instanceof Error) {
      const { message, name, stack } = error;
      const errorCode = (error as any).code || 'N/A';

      const apiErrorComment = `### ❌ An error occurred
- **Error Name**: ${name}
- **Message**: ${message}
- **Code**: ${errorCode}
- **Stack Trace**:
\`\`\`
${stack || 'No stack trace available'}
\`\`\`
`;

      await this.commentService.createComment(context, apiErrorComment);
    } else {
      await this.commentService.createComment(context, 'An unknown error occurred that is not an instance of Error.');
    }
  }
}
