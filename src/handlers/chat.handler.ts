import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config } from '~common/types';
import { aiConfig } from '~configs';
import { isDiscussion, isPullRequest } from '~helpers';
import {
  AppService,
  CacheService,
  GitHubService,
  OpenAiService,
  RateLimitedQueueService,
  TemplateService
} from '~services';
import { chatCommentTemplate, chatPromptTemplate, chatSystemTemplate } from '~templates';
import { ChatSkipConditions } from '~utils';
import { BaseHandler } from './base.handler';

export class ChatHandler extends BaseHandler<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'> {
  private context!: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>;
  private config!: Config;
  private apiKey!: string;

  constructor(
    private readonly openAiService: OpenAiService,
    private readonly appService: AppService,
    private readonly queueService: RateLimitedQueueService,
    private readonly cacheService: CacheService
  ) {
    super();
  }

  async handle(
    context: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>,
    apiKey: string,
    config: Config
  ): Promise<void> {
    this.context = context;
    this.apiKey = apiKey;
    this.config = config;

    try {
      const shouldSkip = await new ChatSkipConditions(
        this.context,
        this.config,
        this.appService,
        this.cacheService,
        apiKey
      ).shouldSkip();

      if (shouldSkip) {
        return;
      }

      const replyContent = await this.generateReplyContent();

      await this.createComment(replyContent);
    } catch (error: unknown) {
      this.handleError(error, this.config, this.context.payload.repository.html_url);
    }
  }

  private async generateReplyContent(): Promise<string> {
    const { comment } = this.context.payload;
    const contextBody = await this.getContextBody();

    const replyMessage = await this.queueService.schedule(() =>
      generateText({
        system: TemplateService.render(chatSystemTemplate, {
          context: contextBody,
          tone: toneDescription[this.config.chat.tone],
          language: this.config.language
        }),
        model: this.openAiService.getModel(
          isPullRequest(this.context.payload) ? aiConfig.models.inlineChat : aiConfig.models.chat,
          this.apiKey
        ),
        prompt: TemplateService.render(chatPromptTemplate, { username: comment.user.login, body: comment.body })
      })
    );

    return replyMessage.text;
  }

  private async createComment(replyContent: string): Promise<void> {
    const renderedContent = TemplateService.render(chatCommentTemplate, { response: replyContent });

    if (isDiscussion(this.context.payload)) {
      await GitHubService.createDiscussionComment(this.context, renderedContent);
    } else if (isPullRequest(this.context.payload)) {
      await GitHubService.createPullRequestReviewComment(this.context, renderedContent);
    } else {
      await GitHubService.createIssueComment(this.context, renderedContent);
    }
  }

  private async getContextBody(): Promise<string> {
    if (isPullRequest(this.context.payload) && this.context.payload.comment.in_reply_to_id) {
      const reviewComment = await GitHubService.getReviewComment(
        this.context,
        this.context.payload.comment.in_reply_to_id
      );

      return reviewComment.data.body;
    }

    // TODO Provide a proper context of previous discussions
    return this.context.payload.comment.body;
  }
}
