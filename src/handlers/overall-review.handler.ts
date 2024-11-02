import { OpenAIProvider } from '@ai-sdk/openai';
import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Label } from '@octokit/webhooks-types';
import { generateObject } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { Config, FileItem, Report, TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
import { GenerateReportError } from '~errors';
import { calculateContentTokens, calculateTokens, generateMarkdown, getPullRequestFilesContent } from '~helpers';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import {
  apiKeyMissingCommentTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate,
  skipCommentTemplate
} from '~templates';

export class OverallReviewHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService,
    private appService: AppService
  ) {}

  async handle(context: Context): Promise<void> {
    try {
      const [apiKey, config] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      if (!apiKey) {
        await this.createApiKeyMissingComment(context);
        return;
      }

      const shouldSkipProcess = await this.shouldSkipProcess(context, config);

      if (shouldSkipProcess) {
        const body = await this.makeSkipComment(context);

        await this.commentService.createComment(context, body);

        return;
      }

      const fileContents = await getPullRequestFilesContent(context);
      const openAiProvider = this.openAiService.createProvider(apiKey);
      const report = await this.generateReport(fileContents, config, openAiProvider);
      const markdown = generateMarkdown(report);

      await this.commentService.createComment(context, markdown);
    } catch (error) {
      this.handleError(error, context);
    }
  }

  private async createApiKeyMissingComment(
    context: Context
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAi.apiKeyName };

    return this.commentService.createComment(
      context,
      this.templateService.render(apiKeyMissingCommentTemplate, replacement)
    );
  }

  private async shouldSkipProcess(context: Context<'pull_request'>, config: Config): Promise<boolean> {
    const { labels } = context.payload.pull_request;
    const shouldSkipForLabels = await this.shouldSkipForLabels(context, config, labels);

    return this.shouldSkipForBranches(config, context) || shouldSkipForLabels;
  }

  private async shouldSkipForLabels(context: Context, config: Config, labels: Label[]): Promise<boolean> {
    const slug = await this.appService.getAppSlug(context);

    return config.run === 'labels' && !labels.some((label) => label.name === slug);
  }

  private shouldSkipForBranches(config: Config, context: Context<'pull_request'>): boolean {
    return (
      config.run === 'branches' &&
      !!config.branches?.length &&
      !config.branches.some((branch) => new RegExp(branch).test(context.payload.pull_request.head.ref))
    );
  }

  private async generateReport(content: FileItem[], config: Config, openAiProvider: OpenAIProvider): Promise<Report[]> {
    try {
      const tpm = calculateTokens(content, config.openAiModel);
      let tpmLength = 0;

      const reportPromises: Promise<Report>[] = content
        .filter((file) => !file.name.match(/\.(png|jpeg|ico)$/i)) // Filter out non-code files
        .map(async (file) => {
          const contentTpm = calculateContentTokens(file.content ?? '', config.openAiModel);
          tpmLength += contentTpm;

          // Check if the file exceeds token limits
          if (contentTpm > appConfig.openAi.maxTpm) {
            return this.makeSkippedLargeFileReport(file);
          }

          // Rate limit logic
          if (tpm > appConfig.openAi.maxTpm && tpmLength > appConfig.openAi.maxTpm - 2000) {
            tpmLength = 0;
            await new Promise((resolve) => setTimeout(resolve, 1000)); // Artificial rate limit management
          }

          try {
            const result = await generateObject({
              model: openAiProvider(config.openAiModel),
              system: `This is a code review system that reviews code quality and provides suggestions to improve code quality and fix bugs or issues. ${!!config.conventions?.length ? `and also check the following conventions strictly: \n${config.conventions}` : ''}`,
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
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? `Failed to generate AI report. ${error.message}`
          : 'Failed to generate AI report. An unknown error occurred.';

      throw new GenerateReportError(errorMessage);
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

  private async makeSkipComment(context: Context<'pull_request'>): Promise<string> {
    const replacement: TemplateReplacement = {
      branchName: context.payload.pull_request.head.ref,
      configFileName: appConfig.github.configFileName,
      drGitHubLabelName: await this.appService.getAppSlug(context)
    };

    return this.templateService.render(skipCommentTemplate, replacement);
  }

  private async handleError(error: unknown, context: Context): Promise<void> {
    if (error instanceof Error) {
      const { message, name, stack } = error;
      const replacement: TemplateReplacement = { name, message, stack: stack || 'No stack trace available' };

      await this.commentService.createComment(
        context,
        this.templateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await this.commentService.createComment(context, this.templateService.render(errorOccurredCommentTemplate));
    }
  }
}
