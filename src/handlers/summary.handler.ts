import { OpenAIProvider } from '@ai-sdk/openai';
import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject, generateText } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDescription } from '~common/consts';
import { Config, FileContent, SummaryFileContext, TemplateReplacement } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { GenerateReportError } from '~errors';
import { calculateContentTokens, isTextContent } from '~helpers';
import { ConfigService, GitHubService, OpenAiService, RateLimitedQueueService, TemplateService } from '~services';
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
    private readonly configService: ConfigService,
    private readonly openAiService: OpenAiService,
    private readonly queueService: RateLimitedQueueService
  ) {}

  async handle(context: Context<'pull_request'>): Promise<void> {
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

      const fileContents = await GitHubService.getPullRequestFilesContent(this.context);
      const openAiProvider = this.openAiService.createProvider(apiKey);
      const summaryFileContexts = await this.generateFileContexts(fileContents, openAiProvider);
      const existingSummaryComment = await this.findExistingSummaryComment();
      const summary = await this.generateSummary(summaryFileContexts, openAiProvider, existingSummaryComment?.body);

      if (existingSummaryComment?.id) {
        await GitHubService.updateComment(context, existingSummaryComment.id, summary);
      } else {
        const summaryCommentBody = TemplateService.render(summaryCommentTemplate, {
          summary,
          updatedAt: new Date().toUTCString()
        });

        await GitHubService.createComment(context, summaryCommentBody);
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
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAiApiKeyName };

    return GitHubService.createComment(this.context, TemplateService.render(apiKeyMissingCommentTemplate, replacement));
  }

  private shouldSkip(): boolean {
    const skipChecks: Array<() => boolean> = [
      (): boolean => !this.config.summary.enabled,
      (): boolean => this.shouldSkipForLabels(),
      (): boolean => this.shouldSkipForTitles(),
      (): boolean => this.shouldSkipForBranches(),
      (): boolean => this.shouldSkipForClosedPullRequests(),
      (): boolean => this.shouldSkipForDraftPullRequests(),
      (): boolean => this.shouldSkipForLockedPullRequests(),
      (): boolean => this.shouldSkipForMergedPullRequests(),
      (): boolean => this.shouldSkipUser()
    ];

    return skipChecks.some((check) => check());
  }

  private shouldSkipForClosedPullRequests(): boolean {
    const { state } = this.context.payload.pull_request;

    return this.config.summary['stop-on']['pull-requests'].closed && state === 'closed';
  }

  private shouldSkipForDraftPullRequests(): boolean {
    const { draft } = this.context.payload.pull_request;

    return this.config.summary['stop-on']['pull-requests'].draft && draft;
  }

  private shouldSkipForLockedPullRequests(): boolean {
    const { locked } = this.context.payload.pull_request;

    return this.config.summary['stop-on']['pull-requests'].locked && locked;
  }

  private shouldSkipForMergedPullRequests(): boolean {
    const { merged } = this.context.payload.pull_request;

    return this.config.summary['stop-on']['pull-requests'].merged && !!merged;
  }

  private shouldSkipForLabels(): boolean {
    const { labels } = this.context.payload.pull_request;

    return this.config.summary.ignore['pull-requests'].label.some((ignored) =>
      labels.some((label) => label.name.toLowerCase().includes(ignored.toLowerCase()))
    );
  }

  private shouldSkipForTitles(): boolean {
    const { title } = this.context.payload.pull_request;

    return this.config.summary.ignore['pull-requests'].title.some((ignored) =>
      title.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipForBranches(): boolean {
    const { ref } = this.context.payload.pull_request.head;

    return this.config.summary.ignore['pull-requests'].branch.some((ignored) =>
      ref.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipUser(): boolean {
    const { user } = this.context.payload.pull_request;
    const { always, never } = this.config.summary.allow['pull-requests'];

    // Allow everyone if both lists are empty
    if (!always.length && !never.length) {
      return false;
    }

    const username = user.login.toLowerCase();

    // Skip if user is excepted or not explicitly allowed
    return (
      never.some((handle) => handle.toLowerCase() === username) ||
      !always.some((handle) => handle.toLowerCase() === username)
    );
  }

  private async generateFileContexts(
    fileContents: FileContent[],
    openAiProvider: OpenAIProvider
  ): Promise<SummaryFileContext[]> {
    try {
      const filesContexts = Promise.all(
        fileContents
          .filter((file) => isTextContent(file.content))
          .map(async (file) => {
            const contentTpm = calculateContentTokens(file.content ?? '', aiConfig.models.summary);

            if (contentTpm > aiConfig.maxTpm) {
              return this.makeSkippedLargeFileContext(file);
            }

            return this.queueService.schedule(async () => {
              try {
                const result = await generateObject<SummaryFileContext>({
                  topP: aiConfig.summaryTopP,
                  model: openAiProvider(aiConfig.models.summary),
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
          })
      );

      return filesContexts;
    } catch (error: unknown) {
      throw new GenerateReportError(
        error instanceof Error
          ? `Failed to generate AI report. ${error.message}`
          : 'Failed to generate AI report. An unknown error occurred.'
      );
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
        topP: aiConfig.summaryTopP,
        model: openAiProvider(aiConfig.models.summary),
        system: TemplateService.render(summarySystemTemplate, {
          tone: toneDescription[this.config.summary.tone],
          language: this.config.language
        }),
        prompt: existingSummaryCommentBody
          ? TemplateService.render(summaryUpdatePromptTemplate, {
              existingSummary: existingSummaryCommentBody,
              filesContext
            })
          : TemplateService.render(summaryCreatePromptTemplate, {
              filesContext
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

      await GitHubService.createComment(
        this.context,
        TemplateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await GitHubService.createComment(this.context, TemplateService.render(errorOccurredCommentTemplate));
    }
  }
}
