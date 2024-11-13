import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config } from '~common/types';
import { aiConfig } from '~configs';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { chatCommentTemplate, chatPromptTemplate, chatSystemTemplate } from '~templates';
import { RateLimitedQueue } from '~utils';

export class PullRequestChatHandler {
  private context!: Context<'pull_request_review_comment'>;
  private config!: Config;
  private queue: RateLimitedQueue;

  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService,
    private appService: AppService
  ) {
    this.queue = new RateLimitedQueue();
  }

  async handle(context: typeof this.context): Promise<void> {
    this.context = context;

    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(this.context),
      this.configService.getConfig(this.context)]);

    this.config = config;

    if (this.shouldSkip()) {
      return;
    }

    const replyContent = await this.generateReplyContent(apiKey, aiConfig.model);

    await this.commentService.createPullRequestReviewComment(this.context, replyContent, this.context.payload.comment);
  }

  private shouldSkip(): boolean {
    const { comment } = this.context.payload;

    return (
      !this.config.chat.enabled['pull-requests'] ||
      !comment.in_reply_to_id ||
      this.shouldSkipForBot() ||
      this.shouldSkipForMention() ||
      this.shouldSkipForLabels() ||
      this.shouldSkipForTitles() ||
      this.shouldSkipForBranches() ||
      this.shouldSkipForClosedPullRequests() ||
      this.shouldSkipForLockedPullRequests() ||
      this.shouldSkipForMergedPullRequests() ||
      this.shouldSkipUser()
    );
  }

  private shouldSkipForMention(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getAppSlug();

    if (this.config.chat.auto) {
      return false;
    }

    return !comment.body.includes(`@${slug}`);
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
    const isExcepted = never.some((n) => n.toLowerCase() === username);
    const isAllowed = always.some((n) => n.toLowerCase() === username);

    // Skip if user is excepted or not explicitly allowed
    return isExcepted || !isAllowed;
  }

  private async getParentComment(): Promise<RestEndpointMethodTypes['pulls']['getReviewComment']['response']> {
    const {
      comment,
      repository: { owner, name }
    } = this.context.payload;

    return this.context.octokit.pulls.getReviewComment({
      owner: owner.login,
      repo: name,
      comment_id: comment.in_reply_to_id!
    });
  }

  private async generateReplyContent(apiKey: string, model: string): Promise<string> {
    const { comment } = this.context.payload;
    const parentComment = await this.getParentComment();
    const openAiProvider = this.openAiService.createProvider(apiKey);
    const replyMessage = await this.queue.schedule(() =>
      generateText({
        system: this.templateService.render(chatSystemTemplate, {
          context: parentComment.data.body,
          tone: toneDescription[this.config.chat.tone],
          language: this.config.language
        }),
        model: openAiProvider(model),
        prompt: this.templateService.render(chatPromptTemplate, { username: comment.user.login, body: comment.body })
      })
    );

    return this.templateService.render(chatCommentTemplate, { response: replyMessage.text });
  }
}
