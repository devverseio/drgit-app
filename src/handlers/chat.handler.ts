import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Handler } from '~common/interfaces';
import { Config } from '~common/types';
import { aiConfig } from '~configs';
import { isDiscussion, isPullRequest } from '~helpers';
import {
  AppService,
  ConfigService,
  GitHubService,
  OpenAiService,
  RateLimitedQueueService,
  TemplateService
} from '~services';
import {
  chatCommentTemplate,
  chatPromptTemplate,
  chatSystemTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate
} from '~templates';
import { ChatSkipConditions } from '~utils';

export class ChatHandler implements Handler<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'> {
  private context!: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>;
  private config!: Config;
  private apiKey!: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly openAiService: OpenAiService,
    private readonly appService: AppService,
    private readonly queueService: RateLimitedQueueService
  ) {}

  async handle(
    context: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>,
    apiKey: string
  ): Promise<void> {
    this.context = context;
    this.apiKey = apiKey;
    this.config = await this.configService.getConfig(this.context);

    const shouldSkip = await new ChatSkipConditions(this.context, this.config, this.appService).shouldSkip();

    if (shouldSkip) {
      return;
    }

    try {
      const replyContent = await this.generateReplyContent();
      await this.postReply(replyContent);
    } catch (error) {
      await this.handleError(error);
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

  private async postReply(replyContent: string): Promise<void> {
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
    const { comment } = this.context.payload;

    if (isPullRequest(this.context.payload) && this.context.payload.comment.in_reply_to_id) {
      const reviewComment = await GitHubService.getReviewComment(
        this.context,
        this.context.payload.comment.in_reply_to_id
      );

      return reviewComment.data.body;
    }

    return comment.body;
  }

  private async handleError(error: unknown): Promise<void> {
    if (error instanceof Error) {
      const replacement = {
        name: error.name,
        message: error.message,
        stack: error.stack || 'No stack trace available'
      };
      await GitHubService.createComment(
        this.context,
        TemplateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await GitHubService.createComment(this.context, TemplateService.render(errorOccurredCommentTemplate));
    }
  }
}
