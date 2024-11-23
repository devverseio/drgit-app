import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDetails } from '~common/consts';
import { Handler } from '~common/interfaces';
import { Config } from '~common/types';
import { aiConfig } from '~configs';
import { isDiscussion, isPullRequest } from '~helpers';
import { AppService, CacheService, GitHubService, OpenAiService, QueueService, TemplateService } from '~services';
import { chatCommentTemplate, chatPromptTemplate, chatSystemTemplate } from '~templates';
import { ChatSkipConditions } from '~utils';

type CommentEvent = 'issue_comment' | 'discussion_comment' | 'pull_request_review_comment';

export class ChatHandler implements Handler<CommentEvent> {
  constructor(
    private readonly openAiService: OpenAiService,
    private readonly appService: AppService,
    private readonly queueService: QueueService,
    private readonly cacheService: CacheService
  ) {}

  async handle(context: Context<CommentEvent>, apiKey: string, config: Config): Promise<void> {
    const shouldSkip = await new ChatSkipConditions(
      context,
      config,
      this.appService,
      this.cacheService,
      this.queueService,
      apiKey
    ).shouldSkip();

    if (shouldSkip) {
      return;
    }

    const replyContent = await this.generateReplyContent(context, apiKey, config);

    await this.createComment(context, replyContent);
  }

  private async generateReplyContent(context: Context<CommentEvent>, apiKey: string, config: Config): Promise<string> {
    const { comment } = context.payload;
    const contextBody = await this.getContextBody(context);

    const replyMessage = await this.queueService.schedule(() =>
      generateText({
        system: TemplateService.render(chatSystemTemplate, {
          context: contextBody,
          tone: toneDetails[config.chat.tone],
          language: config.language
        }),
        model: this.openAiService.getModel(
          isPullRequest(context.payload) ? aiConfig.model.inlineComment : aiConfig.model.comment,
          apiKey
        ),
        prompt: TemplateService.render(chatPromptTemplate, { username: comment.user.login, body: comment.body })
      })
    );

    return replyMessage.text;
  }

  private async createComment(context: Context<CommentEvent>, replyContent: string): Promise<void> {
    const renderedContent = TemplateService.render(chatCommentTemplate, { response: replyContent });

    if (isDiscussion(context.payload)) {
      await this.queueService.schedule(() => GitHubService.createDiscussionComment(context, renderedContent));
    } else if (isPullRequest(context.payload)) {
      await this.queueService.schedule(() => GitHubService.createPullRequestReviewComment(context, renderedContent));
    } else {
      await this.queueService.schedule(() => GitHubService.createIssueComment(context, renderedContent));
    }
  }

  private async getContextBody(context: Context<CommentEvent>): Promise<string> {
    return this.queueService.schedule(async () => {
      if (isPullRequest(context.payload) && context.payload.comment.in_reply_to_id) {
        const reviewComment = await GitHubService.getReviewComment(context, context.payload.comment.in_reply_to_id);

        return reviewComment.data.body;
      }

      // TODO Provide a proper context of previous discussions
      return context.payload.comment.body;
    });
  }
}
