import { WebhookEventName } from '@octokit/webhooks-types';
import { Context } from 'probot';
import { Config } from '~common/types';
import { SystemError } from '~errors';
import { isInlineComment } from '~helpers';
import { AppService, CacheService, GitHubService, QueueService } from '~services';
import { ChatSkipConditions } from '~utils';

type CommentEvent =
  | 'issue_comment'
  | 'discussion_comment'
  | 'pull_request_review_comment'
  | 'discussion'
  | 'issues'
  | 'pull_request';

interface Handler<Event extends WebhookEventName> {
  handle(
    context: Context<Event>,
    apiKey: string,
    config: Config
  ): Promise<{
    reviewTriggered: boolean;
  }>;
}

export class ChatCommandHandler implements Handler<CommentEvent> {
  constructor(
    private readonly appService: AppService,
    private readonly queueService: QueueService,
    private readonly cacheService: CacheService
  ) {}

  async handle(
    context: Context<CommentEvent>,
    apiKey: string,
    config: Config
  ): Promise<{
    reviewTriggered: boolean;
  }> {
    const shouldSkip = await new ChatSkipConditions(
      context,
      config,
      this.appService,
      this.cacheService,
      this.queueService,
      apiKey
    ).shouldSkip();

    if (shouldSkip) {
      return {
        reviewTriggered: false
      };
    }
    const contextBody = await this.getContextBody(context);

    if (contextBody?.includes('dr-github-pro review')) {
      return { reviewTriggered: true };
    }

    return {
      reviewTriggered: false
    };
  }

  private async getContextBody(context: Context<CommentEvent>): Promise<string | null> {
    return this.queueService.schedule(async () => {
      if (isInlineComment(context.payload) && context.payload.comment.in_reply_to_id) {
        const reviewComment = await GitHubService.getReviewComment(context, context.payload.comment.in_reply_to_id);

        return reviewComment.data.body;
      }

      if ('comment' in context.payload) {
        return context.payload.comment.body;
      } else if ('discussion' in context.payload) {
        return context.payload.discussion.body;
      } else {
        if ('issue' in context.payload) {
          return context.payload.issue.body;
        }
        throw new SystemError('Unhandled payload type');
      }
    });
  }
}
