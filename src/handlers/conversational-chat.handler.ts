import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { PullRequestReviewComment, Repository } from '@octokit/webhooks-types';
import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config, TemplateReplacement } from '~common/types';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { replyForReviewCommentTemplate, replyForReviewPromptTemplate, replyForReviewSystemTemplate } from '~templates';

export class ConversationalChatHandler {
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

    this.config = config;

    const shouldReply = await this.shouldReply();

    if (!shouldReply) {
      return;
    }

    const replyMessage = await this.generateReplyMessage(apiKey, config.openAiModel);
    if (replyMessage) {
      await this.commentService.createReplyForReview(this.context, replyMessage, this.context.payload.comment);
    }
  }

  private async shouldReply(): Promise<boolean> {
    const { comment } = this.context.payload;

    if (!this.mentionRegex) {
      const slug = await this.appService.getAppSlug(this.context);

      if (slug) {
        this.mentionRegex = new RegExp(`@${slug}`, 'g');
      }
    }

    return this.config.autoReply || !!this.mentionRegex?.test(comment.body);
  }

  private async generateReplyMessage(apiKey: string, model: string): Promise<string | null> {
    const { comment, repository } = this.context.payload;
    const appNodeId = await this.appService.getAppNodeId(this.context);

    if (!comment.in_reply_to_id || comment.user.node_id === appNodeId) {
      return null;
    }

    const parentComment = await this.fetchComment(repository, comment.in_reply_to_id);

    return this.buildReplyContent(apiKey, model, parentComment.data.body, comment);
  }

  private async fetchComment(
    repository: Repository,
    commentId: number
  ): Promise<RestEndpointMethodTypes['pulls']['getReviewComment']['response']> {
    const { owner, name } = repository;

    return this.context.octokit.pulls.getReviewComment({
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
      system: {
        body: parentCommentBody,
        tone: this.config.tone,
        toneDescription: toneDescription[this.config.tone],
        language: this.config.language
      },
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
