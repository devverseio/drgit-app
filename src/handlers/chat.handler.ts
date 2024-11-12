import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config, TemplateReplacement } from '~common/types';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import {
  chatCommentTemplate,
  chatPromptTemplate,
  chatSystemTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate
} from '~templates';
import { RateLimitedQueue } from '~utils';

export class ChatHandler {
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

  async handle(context: Context<'pull_request_review_comment'>): Promise<void> {
    this.context = context;

    try {
      this.config = await this.configService.getConfig(this.context);

      if (this.shouldSkip()) {
        return;
      }

      const replyContent = await this.generateReplyContent();

      await this.commentService.createReplyForReviewComment(this.context, replyContent, this.context.payload.comment);
    } catch (error) {
      this.handleError(error);
    }
  }

  private shouldSkip(): boolean {
    const { comment } = this.context.payload;

    return (
      !this.config.chat.enabled ||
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

    return this.config.chat.ignore.label.some((ignored) => labels.some((label) => label.name.includes(ignored)));
  }

  private shouldSkipForTitles(): boolean {
    const { title } = this.context.payload.pull_request;

    return this.config.chat.ignore.title.some((ignored) => title.includes(ignored));
  }

  private shouldSkipForBranches(): boolean {
    const { ref } = this.context.payload.pull_request.head;

    return this.config.chat.ignore.branch.some((ignored) => ref.includes(ignored));
  }

  private shouldSkipForBot(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getBotSlug();

    return comment.user.login === slug;
  }

  private shouldSkipForClosedPullRequests(): boolean {
    const { state } = this.context.payload.pull_request;

    return this.config.chat['stop-on'].closed && state === 'closed';
  }

  private shouldSkipForLockedPullRequests(): boolean {
    const { locked } = this.context.payload.pull_request;

    return this.config.chat['stop-on'].locked && locked;
  }

  private shouldSkipForMergedPullRequests(): boolean {
    const { merged_at } = this.context.payload.pull_request;

    return this.config.chat['stop-on'].merged && !!merged_at;
  }

  private shouldSkipUser(): boolean {
    const { comment } = this.context.payload;
    const { always, never } = this.config.chat.allow;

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

  private async fetchComment(): Promise<RestEndpointMethodTypes['pulls']['getReviewComment']['response']> {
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

  private async generateReplyContent(): Promise<string> {
    const { comment } = this.context.payload;
    const parentComment = await this.fetchComment();
    const replyMessage = await this.queue.schedule(() =>
      generateText({
        system: this.templateService.render(chatSystemTemplate, {
          context: parentComment.data.body,
          tone: toneDescription[this.config.chat.tone],
          language: this.config.language
        }),
        model: this.openAiService.getModel(this.config.model),
        prompt: this.templateService.render(chatPromptTemplate, { username: comment.user.login, body: comment.body })
      })
    );

    return this.templateService.render(chatCommentTemplate, { response: replyMessage.text });
  }

  private async handleError(error: unknown): Promise<void> {
    if (error instanceof Error) {
      const replacement: TemplateReplacement = {
        name: error.name,
        message: error.message,
        stack: error.stack || 'No stack trace available'
      };
      await this.commentService.createComment(
        this.context,
        this.templateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await this.commentService.createComment(this.context, this.templateService.render(errorOccurredCommentTemplate));
    }
  }
}
