import { OpenAIProvider } from '@ai-sdk/openai';
import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject, generateText } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDescription } from '~common/consts';
import { Config, FileContent, SummaryFileContext, TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
import { GenerateReportError } from '~errors';
import { calculateContentTokens, calculateTokens, getPullRequestFilesContent, isTextContent } from '~helpers';
import { CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import {
  apiKeyMissingCommentTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate,
  summaryCommentTemplate,
  summaryCreatePromptTemplate,
  summarySystemTemplate,
  summaryUpdatePromptTemplate
} from '~templates';

export class SummaryHandler {
  private context!: Context<'pull_request'>;
  private config!: Config;

  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService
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

      this.config = config;

      if (this.shouldSkip()) {
        return;
      }

      const fileContents = await getPullRequestFilesContent(this.context);
      const openAiProvider = this.openAiService.createProvider(apiKey);
      const summaryFileContexts = await this.generateFileContexts(fileContents, openAiProvider);
      const existingSummaryComment = await this.findExistingSummaryComment();
      const summary = await this.generateSummary(summaryFileContexts, openAiProvider, existingSummaryComment?.body);

      if (existingSummaryComment?.id) {
        await this.commentService.updateComment(context, existingSummaryComment.id, summary);
      } else {
        const summaryCommentBody = this.templateService.render(summaryCommentTemplate, {
          summary,
          updatedAt: new Date().toUTCString()
        });

        await this.commentService.createComment(context, summaryCommentBody);
      }
    } catch (error) {
      this.handleError(error);
    }
  }

  private async findExistingSummaryComment(): Promise<
    RestEndpointMethodTypes['issues']['listComments']['response']['data'][number] | undefined
  > {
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
    return comments.find((comment) => comment.body?.includes('## Summary by Dr. GitHub'));
  }

  private async createApiKeyMissingComment(): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAi.apiKeyName };

    return this.commentService.createComment(
      this.context,
      this.templateService.render(apiKeyMissingCommentTemplate, replacement)
    );
  }

  private shouldSkip(): boolean {
    return (
      !this.config.summary.enabled ||
      this.shouldSkipForLabels() ||
      this.shouldSkipForTitles() ||
      this.shouldSkipForBranches() ||
      this.shouldSkipForClosedPullRequests() ||
      this.shouldSkipForLockedPullRequests() ||
      this.shouldSkipForMergedPullRequests()
    );
  }

  private shouldSkipForClosedPullRequests(): boolean {
    const { state } = this.context.payload.pull_request;

    return this.config.summary.stopOn.closed && state === 'closed';
  }

  private shouldSkipForLockedPullRequests(): boolean {
    const { locked } = this.context.payload.pull_request;

    return this.config.summary.stopOn.locked && locked;
  }

  private shouldSkipForMergedPullRequests(): boolean {
    const { merged } = this.context.payload.pull_request;

    return this.config.summary.stopOn.merged && !!merged;
  }

  private shouldSkipForLabels(): boolean {
    const { labels } = this.context.payload.pull_request;

    return this.config.summary.ignore.label.some((ignored) => labels.some((label) => label.name.includes(ignored)));
  }

  private shouldSkipForTitles(): boolean {
    const { title } = this.context.payload.pull_request;

    return this.config.summary.ignore.title.some((ignored) => title.includes(ignored));
  }

  private shouldSkipForBranches(): boolean {
    const { ref } = this.context.payload.pull_request.head;

    return this.config.summary.ignore.branch.some((ignored) => ref.includes(ignored));
  }

  private async generateFileContexts(
    fileContents: FileContent[],

    openAiProvider: OpenAIProvider
  ): Promise<SummaryFileContext[]> {
    try {
      const tpm = calculateTokens(fileContents, this.config.model);
      let tpmLength = 0;

      const reportPromises = fileContents
        .filter((file) => isTextContent(file.content))
        .map<Promise<SummaryFileContext>>(async (file) => {
          const contentTpm = calculateContentTokens(file.content ?? '', this.config.model);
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
              model: openAiProvider(this.config.model),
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
    openAiProvider: OpenAIProvider,
    existingSummaryCommentBody: string | undefined
  ): Promise<string> {
    try {
      const filesContext = summaryContexts.map((file) => file.path + ': ' + file.context).join('\n');
      const result = await generateText({
        topP: appConfig.openAi.summaryTopP,
        model: openAiProvider(this.config.model),
        system: this.templateService.render(summarySystemTemplate, {
          tone: this.config.summary.tone,
          toneDescription: toneDescription[this.config.summary.tone],
          language: this.config.language
        }),
        prompt: existingSummaryCommentBody
          ? this.templateService.render(summaryUpdatePromptTemplate, {
              existingSummary: existingSummaryCommentBody,
              filesContext,
              profile: this.config.summary.profile
            })
          : this.templateService.render(summaryCreatePromptTemplate, {
              filesContext,
              profile: this.config.summary.profile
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
