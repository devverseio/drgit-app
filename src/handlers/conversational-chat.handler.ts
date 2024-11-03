import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { PullRequestReviewComment, Repository } from '@octokit/webhooks-types';
import { generateText } from 'ai';
import { Context } from 'probot';
import { Config, TemplateReplacement } from '~common/types';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { replyForReviewComment, replyForReviewPrompt, replyForReviewSystem } from '~templates';

export class ConversationalChatHandler {
  private mentionRegex?: RegExp;

  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService,
    private appService: AppService
  ) {}

  async handle(context: Context<'pull_request_review_comment'>): Promise<void> {
    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(context),
      this.configService.getConfig(context)]);

    const shouldReply = await this.shouldReply(context, config);

    if (!shouldReply) {
      return;
    }

    const replyMessage = await this.generateReplyMessage(context, apiKey, config.openAiModel);
    if (replyMessage) {
      await this.commentService.createReplyForReview(context, replyMessage, context.payload.comment);
    }
  }

  private async shouldReply(context: Context<'pull_request_review_comment'>, config: Config): Promise<boolean> {
    const { comment } = context.payload;

    if (!this.mentionRegex) {
      const slug = await this.appService.getAppSlug(context);

      if (slug) {
        this.mentionRegex = new RegExp(`@${slug}`, 'g');
      }
    }

    return config.autoReply || !!this.mentionRegex?.test(comment.body);
  }

  private async generateReplyMessage(
    context: Context<'pull_request_review_comment'>,
    apiKey: string,
    model: string
  ): Promise<string | null> {
    const { comment, repository } = context.payload;
    const appNodeId = await this.appService.getAppNodeId(context);

    if (!comment.in_reply_to_id || comment.user.node_id === appNodeId) {
      return null;
    }

    const parentComment = await this.fetchComment(context, repository, comment.in_reply_to_id);

    return this.buildReplyContent(apiKey, model, parentComment.data.body, comment);
  }

  private async fetchComment(
    context: Context<'pull_request_review_comment'>,
    repository: Repository,
    commentId: number
  ): Promise<RestEndpointMethodTypes['pulls']['getReviewComment']['response']> {
    const { owner, name } = repository;

    return context.octokit.pulls.getReviewComment({
      owner: owner.login,
      repo: name,
      comment_id: commentId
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
      system: this.templateService.render(replyForReviewSystem, replacements.system),
      model: openAiProvider(model),
      prompt: this.templateService.render(replyForReviewPrompt, replacements.prompt)
    });

    return this.templateService.render(replyForReviewComment, { response: replyMessage.text });
  }
}
