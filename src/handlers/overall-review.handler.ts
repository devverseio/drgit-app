import { createOpenAI } from '@ai-sdk/openai';
import { generateObject } from 'ai';
import Handlebars from 'handlebars';
import { Context } from 'probot';
import { z } from 'zod';
import { openAiModels } from '~common/consts';
import { InternalErrorCode } from '~common/enums';
import { DrGitHubConfig, FileItem, OpenAiModel, Report, ReturnData, TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
import {
  calculateTpm,
  estimateTokenCount,
  generateMarkdown,
  getPullRequestFilesContent,
  handleReturnData,
  handleReturnError
} from '~helpers';
import { CommentService, ConfigService } from '~services';
import { apiKeyMissingCommentTemplate, skipCommentTemplate } from '~templates';

export class OverallReviewHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService
  ) {}

  async handle(context: Context) {
    try {
      const [apiKey, drGitHubConfig] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      if (drGitHubConfig.hasError) {
        throw new Error(drGitHubConfig.errorMessage);
      }

      if (!apiKey) {
        return this.createApiKeyMissingComment(context);
      }

      if (this.shouldSkipProcessing(drGitHubConfig.data, context)) {
        // TODO Skip creating a comment if the branch is skipped, it's not required
        return this.commentService.createComment(context, this.makeSkipComment(context));
      }

      const fileContents = await getPullRequestFilesContent(context);

      if (fileContents.hasError) {
        throw new Error(fileContents.errorMessage);
      }

      const report = await this.generateReport(fileContents.data, apiKey, drGitHubConfig.data);

      if (report.hasError) {
        throw new Error(report.errorMessage);
      }

      const markdown = generateMarkdown(report.data);

      await this.commentService.createComment(context, markdown);
    } catch (err: any) {
      this.handleError(err, context);
    }
  }

  private async createApiKeyMissingComment(context: Context): Promise<void> {
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAi.apiKeyName };
    const template = Handlebars.compile(apiKeyMissingCommentTemplate);

    await this.commentService.createComment(context, template(replacement));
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

  private generateReport(data: FileItem[], apiKey: string, drGitHubConfig: DrGitHubConfig) {
    const tpm = calculateTpm(data);

    return this.generateAiReport(data, tpm, apiKey, drGitHubConfig.openAiModel, drGitHubConfig.conventions);
  }

  private async generateAiReport(
    contents: FileItem[],
    projectTpm: number,
    apiKey: string,
    model?: OpenAiModel,
    conventions?: string
  ): Promise<ReturnData<Report[]>> {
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

      return handleReturnData(report);
    } catch (error: any) {
      return handleReturnError(
        error,
        InternalErrorCode.GENERATE_AI_REPORT,
        'Failed to generate AI report. ' + error.message
      );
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
    const template = Handlebars.compile(skipCommentTemplate);

    return template(replacement);
  }

  private handleError(err: Error, context: Context): void {
    // Logging or error handling logic, e.g., notify admin or log to a service
    console.error('Error processing pull request:', err.message);
  }
}
