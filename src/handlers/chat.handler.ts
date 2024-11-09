import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { PullRequestReviewComment } from '@octokit/webhooks-types';
import { generateText } from 'ai';
import { Context } from 'probot';
import { Config, TemplateReplacement } from '~common/types';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { replyForReviewCommentTemplate, replyForReviewPromptTemplate, replyForReviewSystemTemplate } from '~templates';

export class ChatHandler {
  private mentionRegex?: RegExp;
  private context!: Context<'pull_request_review_comment'>;
  private config!: Config;

  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService,
    private appService: AppService
  ) {}

  async handle(context: Context<'pull_request_review_comment'>): Promise<void> {
    this.context = context;

    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(this.context),
      this.configService.getConfig(this.context)]);

    const shouldSkipProcess = await this.shouldSkipProcess();

    if (shouldSkipProcess) {
      return;
    }

    this.config = config;

    const replyMessage = await this.generateReplyMessage(apiKey, this.config.model);
    if (replyMessage) {
      await this.commentService.createReplyForReview(this.context, replyMessage, this.context.payload.comment);
    }
  }

  private async shouldSkipProcess(): Promise<boolean> {
    const { comment } = this.context.payload;
    const slug = await this.appService.getAppSlug(this.context);

    if (!this.mentionRegex) {
      if (slug) {
        this.mentionRegex = new RegExp(`@${slug}`, 'g');
      }
    }

    return (
      (await this.shouldSkipForBot()) &&
      this.config.chat.enabled &&
      !!this.mentionRegex?.test(comment.body) &&
      this.shouldSkipForClosedPullRequests() &&
      this.shouldSkipForLockedPullRequests() &&
      this.shouldSkipForMergedPullRequests()
    );
  }

  private async shouldSkipForBot(): Promise<boolean> {
    const { comment } = this.context.payload;
    const slug = await this.appService.getAppSlug(this.context);

    return !comment.in_reply_to_id && comment.user.login === `${slug}[bot]`;
  }

  private shouldSkipForClosedPullRequests(): boolean {
    const { state } = this.context.payload.pull_request;

    return this.config.chat.stopOn.closed && state === 'closed';
  }

  private shouldSkipForLockedPullRequests(): boolean {
    const { locked } = this.context.payload.pull_request;

    return this.config.chat.stopOn.locked && locked;
  }

  private shouldSkipForMergedPullRequests(): boolean {
    const { merged_at } = this.context.payload.pull_request;

    return this.config.chat.stopOn.merged && !!merged_at;
  }

  private async generateReplyMessage(apiKey: string, model: string): Promise<string | null> {
    const { comment } = this.context.payload;
    const parentComment = await this.fetchComment();

    return this.buildReplyContent(apiKey, model, parentComment.data.body, comment);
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

  private async buildReplyContent(
    apiKey: string,
    model: string,
    parentCommentBody: string,
    comment: PullRequestReviewComment
  ): Promise<string> {
    const replacements: Record<'system' | 'prompt', TemplateReplacement> = {
      system: { body: parentCommentBody },
      prompt: { username: comment.user.login, body: comment.body }
    };

    const openAiProvider = this.openAiService.createProvider(apiKey);
    const replyMessage = await generateText({
      system: this.templateService.render(replyForReviewSystemTemplate, replacements.system),
      model: openAiProvider(model),
      prompt: this.templateService.render(replyForReviewPromptTemplate, replacements.prompt)
    });

    return this.templateService.render(replyForReviewCommentTemplate, { response: replyMessage.text });
  }
}
