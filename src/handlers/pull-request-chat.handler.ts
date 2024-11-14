import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config } from '~common/types';
import { aiConfig } from '~configs';
import {
  AppService,
  ConfigService,
  GitHubService,
  OpenAiService,
  RateLimitedQueueService,
  TemplateService
} from '~services';
import { chatCommentTemplate, chatPromptTemplate, chatSystemTemplate } from '~templates';

export class PullRequestChatHandler {
  private context!: Context<'pull_request_review_comment'>;
  private config!: Config;

  constructor(
    private readonly configService: ConfigService,
    private readonly openAiService: OpenAiService,
    private readonly appService: AppService,
    private readonly queueService: RateLimitedQueueService
  ) {}

  async handle(context: Context<'pull_request_review_comment'>): Promise<void> {
    this.context = context;

    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(this.context),
      this.configService.getConfig(this.context)]);

    this.config = config;

    if (this.shouldSkip()) {
      return;
    }

    const replyContent = await this.generateReplyContent(apiKey);

    await GitHubService.createPullRequestReviewComment(this.context, replyContent, this.context.payload.comment);
  }

  private shouldSkip(): boolean {
    const { comment } = this.context.payload;

    const skipChecks = [
      (): boolean => !this.config.chat.enabled['pull-requests'],
      (): boolean => !comment.in_reply_to_id,
      (): boolean => this.shouldSkipForBot(),
      (): boolean => this.shouldSkipForMention(),
      (): boolean => this.shouldSkipForLabels(),
      (): boolean => this.shouldSkipForTitles(),
      (): boolean => this.shouldSkipForBranches(),
      (): boolean => this.shouldSkipForClosedPullRequests(),
      (): boolean => this.shouldSkipForLockedPullRequests(),
      (): boolean => this.shouldSkipForMergedPullRequests(),
      (): boolean => this.shouldSkipUser()
    ];

    return skipChecks.some((check) => check());
  }

  private shouldSkipForMention(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getAppSlug();

    return !this.config.chat.auto && !comment.body.includes(`@${slug}`);
  }

  private shouldSkipForLabels(): boolean {
    const { labels } = this.context.payload.pull_request;

    return this.config.chat.ignore['pull-requests'].label.some((ignored) =>
      labels.some((label) => label.name.toLowerCase().includes(ignored.toLowerCase()))
    );
  }

  private shouldSkipForTitles(): boolean {
    const { title } = this.context.payload.pull_request;

    return this.config.chat.ignore['pull-requests'].title.some((ignored) =>
      title.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipForBranches(): boolean {
    const { ref } = this.context.payload.pull_request.head;

    return this.config.chat.ignore['pull-requests'].branch.some((ignored) =>
      ref.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipForBot(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getBotSlug();

    return comment.user.login === slug;
  }

  private shouldSkipForClosedPullRequests(): boolean {
    const { state } = this.context.payload.pull_request;

    return this.config.chat['stop-on']['pull-requests'].closed && state === 'closed';
  }

  private shouldSkipForLockedPullRequests(): boolean {
    const { locked } = this.context.payload.pull_request;

    return this.config.chat['stop-on']['pull-requests'].locked && locked;
  }

  private shouldSkipForMergedPullRequests(): boolean {
    const { merged_at } = this.context.payload.pull_request;

    return this.config.chat['stop-on']['pull-requests'].merged && !!merged_at;
  }

  private shouldSkipUser(): boolean {
    const { comment } = this.context.payload;
    const { always, never } = this.config.chat.allow['pull-requests'];

    // Allow everyone if both lists are empty
    if (!always.length && !never.length) {
      return false;
    }

    const username = comment.user.login.toLowerCase();

    // Skip if user is excepted or not explicitly allowed
    return (
      never.some((handle) => handle.toLowerCase() === username) ||
      !always.some((handle) => handle.toLowerCase() === username)
    );
  }

  private async generateReplyContent(apiKey: string): Promise<string> {
    const { comment } = this.context.payload;
    const parentComment = await GitHubService.getReviewComment(this.context, comment.in_reply_to_id!);
    const openAiProvider = this.openAiService.createProvider(apiKey);
    const replyMessage = await this.queueService.schedule(() =>
      generateText({
        system: TemplateService.render(chatSystemTemplate, {
          context: parentComment.data.body,
          tone: toneDescription[this.config.chat.tone],
          language: this.config.language
        }),
        model: openAiProvider(aiConfig.models.chat),
        prompt: TemplateService.render(chatPromptTemplate, { username: comment.user.login, body: comment.body })
      })
    );

    return TemplateService.render(chatCommentTemplate, { response: replyMessage.text });
  }
}
