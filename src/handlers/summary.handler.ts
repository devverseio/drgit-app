import { OpenAIProvider } from '@ai-sdk/openai';
import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Label } from '@octokit/webhooks-types';
import { generateObject, generateText } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDescription } from '~common/consts';
import { Config, FileContent, SummaryFileContext, TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
import { GenerateReportError } from '~errors';
import { calculateContentTokens, calculateTokens, getPullRequestFilesContent, isTextContent } from '~helpers';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import {
  apiKeyMissingCommentTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate,
  skipCommentTemplate,
  summaryCommentTemplate,
  summarySystemTemplate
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
      const summaryFileContexts = await this.generateFileContexts(fileContents, config, openAiProvider);
      const summary = await this.generateSummary(summaryFileContexts, config, openAiProvider);
      const existingCommentId = await this.findExistingSummaryCommentId();

      const summaryCommentBody = this.templateService.render(summaryCommentTemplate, {
        summary,
        updatedAt: new Date().toString()
      });

      if (existingCommentId) {
        await this.commentService.updateComment(context, existingCommentId, summaryCommentBody);
      } else {
        await this.commentService.createComment(context, summaryCommentBody);
      }
    } catch (error) {
      this.handleError(error);
    }
  }

  private async findExistingSummaryCommentId(): Promise<number | undefined> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = this.context;

    const { data: comments } = await octokit.issues.listComments({
      owner: repository.owner.login,
      repo: repository.name,
      issue_number: pull_request.number
    });

    // FIX This should be handled automatically or use a better way to detect
    const summaryComment = comments.find((comment) => comment.body?.includes('## Summary by Dr. GitHub'));

    return summaryComment?.id;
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

  private async generateFileContexts(
    fileContents: FileContent[],
    config: Config,
    openAiProvider: OpenAIProvider
  ): Promise<SummaryFileContext[]> {
    try {
      const tpm = calculateTokens(fileContents, config.openAiModel);
      let tpmLength = 0;

      const reportPromises = fileContents
        .filter((file) => isTextContent(file.content))
        .map<Promise<SummaryFileContext>>(async (file) => {
          const contentTpm = calculateContentTokens(file.content ?? '', config.openAiModel);
          tpmLength += contentTpm;

          // Check if the file exceeds token limits
          if (contentTpm > appConfig.openAi.maxTpm) {
            return this.makeSkippedLargeFileContext(file);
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
                name: z.string().describe('The name of the file'),
                path: z.string().describe('The path of the file'),
                context: z.string().describe('The context of the file')
              })
            });

            return result.object;
          } catch {
            return this.makeSkippedLargeFileContext(file);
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
    summaryContexts: SummaryFileContext[],
    config: Config,
    openAiProvider: OpenAIProvider
  ): Promise<string> {
    try {
      const filesContext = summaryContexts.map((file) => file.path + ': ' + file.context).join('\n');
      const result = await generateText({
        topP: appConfig.openAi.summaryTopP,
        model: openAiProvider(config.openAiModel),
        system: this.templateService.render(summarySystemTemplate, {
          tone: config.tone,
          toneDescription: toneDescription[config.tone]
        }),
        prompt: this.templateService.render(summarySystemTemplate, {
          context: filesContext,
          tone: config.tone,
          toneDescription: toneDescription[config.tone]
        })
      });

      return result.text;
    } catch {
      return 'No summary available';
    }
  }

  private makeSkippedLargeFileContext(fileContent: FileContent): SummaryFileContext {
    const { name, path } = fileContent;

    return {
      name,
      path,
      context: "Skipped due to the API's rate limitation."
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
