import { OpenAIProvider } from '@ai-sdk/openai';
import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Label } from '@octokit/webhooks-types';
import { generateObject, generateText } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { Config, FileItem, Summary, SummaryFileContext, TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
import { GenerateReportError } from '~errors';
import { calculateContentTokens, calculateTokens, getPullRequestFilesContent } from '~helpers';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import {
  apiKeyMissingCommentTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate,
  skipCommentTemplate
} from '~templates';

export class SummaryHandler {
  private context!: Context<'pull_request'>;

  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService,
    private appService: AppService
  ) {}

  async handle(context: Context): Promise<void> {
    this.context = context;

    try {
      const [apiKey, config] = await Promise.all([
        this.configService.getApiKey(this.context),
        this.configService.getConfig(this.context)]);

      if (!apiKey) {
        await this.createApiKeyMissingComment();
        return;
      }

      const shouldSkipProcess = await this.shouldSkipProcess(config);

      if (shouldSkipProcess) {
        const body = await this.makeSkipComment();

        await this.commentService.createComment(this.context, body);

        return;
      }

      const fileContents = await getPullRequestFilesContent(this.context);
      const openAiProvider = this.openAiService.createProvider(apiKey);
      const summaryContext = await this.generateFileContext(fileContents, config, openAiProvider);
      const summary = await this.generateSummary(summaryContext, config, openAiProvider);
      const existingCommentId = await this.findExistingSummaryCommentId(context);

      const summaryBody = `
## Summary by Dr. GitHub
${summary}

---
Last updated at ${new Date().toString()}
     `;

      if (existingCommentId) {
        await this.commentService.updateComment(context, existingCommentId, summaryBody);
      } else {
        await this.commentService.createComment(context, summaryBody);
      }
    } catch (error) {
      this.handleError(error);
    }
  }

  async findExistingSummaryCommentId(context: Context<'pull_request'>): Promise<number | null> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    const { data: comments } = await octokit.issues.listComments({
      owner: repository.owner.login,
      repo: repository.name,
      issue_number: pull_request.number
    });

    const summaryComment = comments.find((comment) => comment.body?.includes('## Summary by Dr. GitHub'));
    return summaryComment ? summaryComment.id : null;
  }

  private async createApiKeyMissingComment(): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAi.apiKeyName };

    return this.commentService.createComment(
      this.context,
      this.templateService.render(apiKeyMissingCommentTemplate, replacement)
    );
  }

  private async shouldSkipProcess(config: Config): Promise<boolean> {
    const { labels } = this.context.payload.pull_request;
    const shouldSkipForLabels = await this.shouldSkipForLabels(config, labels);

    return this.shouldSkipForBranches(config) || shouldSkipForLabels;
  }

  private async shouldSkipForLabels(config: Config, labels: Label[]): Promise<boolean> {
    const slug = await this.appService.getAppSlug(this.context);

    return config.run === 'labels' && !labels.some((label) => label.name === slug);
  }

  private shouldSkipForBranches(config: Config): boolean {
    return (
      config.run === 'branches' &&
      !!config.branches?.length &&
      !config.branches.some((branch) => new RegExp(branch).test(this.context.payload.pull_request.head.ref))
    );
  }

  private async generateFileContext(
    content: FileItem[],
    config: Config,
    openAiProvider: OpenAIProvider
  ): Promise<SummaryFileContext[]> {
    try {
      const tpm = calculateTokens(content, config.openAiModel);
      let tpmLength = 0;

      const reportPromises: Promise<SummaryFileContext>[] = content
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
              topP: 0.3,
              model: openAiProvider(config.openAiModel),
              system: `This is a Context Generator AI system which reads the content of the file and generates the context for the given file.`,
              prompt: `Filename: ${file.name}\nPath: ${file.path}\nContent:\n${file.content}`,
              schema: z.object({
                filename: z.string().describe('The name of the file'),
                path: z.string().describe('The path of the file'),
                context: z.string().describe('The context of the file')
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

  private async generateSummary(
    summaryContext: SummaryFileContext[],
    config: Config,
    openAiProvider: OpenAIProvider
  ): Promise<Summary> {
    try {
      const filesContext = summaryContext.map((file) => file.path + ': ' + file.context).join('\n');
      const result = await generateText({
        topP: 0.3,
        model: openAiProvider(config.openAiModel),
        system: `This is a Summary Maker AI system which generates summary for the Pull Requet based on the context of the changedFiles data.
        output format:
        <summary>
        `,
        prompt: `Context of all files changed: ${filesContext}`
      });

      return result.text;
    } catch {
      return 'No Summary available';
    }
  }

  private makeSkippedLargeFileReport(file: FileItem): SummaryFileContext {
    return {
      filename: file.name,
      path: file.path,
      context: 'Skipped due to api rate limits.'
    };
  }

  private async makeSkipComment(): Promise<string> {
    const replacement: TemplateReplacement = {
      branchName: this.context.payload.pull_request.head.ref,
      configFileName: appConfig.github.configFileName,
      drGitHubLabelName: await this.appService.getAppSlug(this.context)
    };

    return this.templateService.render(skipCommentTemplate, replacement);
  }

  private async handleError(error: unknown): Promise<void> {
    if (error instanceof Error) {
      const { message, name, stack } = error;
      const replacement: TemplateReplacement = { name, message, stack: stack || 'No stack trace available' };

      await this.commentService.createComment(
        this.context,
        this.templateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await this.commentService.createComment(this.context, this.templateService.render(errorOccurredCommentTemplate));
    }
  }
}
