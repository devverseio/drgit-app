import { Probot } from 'probot';
import {
  DiscussionChatHandler,
  IssueChatHandler,
  PullRequestChatHandler,
  ReviewHandler,
  SummaryHandler
} from '~handlers';
import { AppService, ConfigService, OpenAiService, RateLimitedQueueService } from '~services';

export default (app: Probot): void => {
  const configService = ConfigService.getInstance();
  const openAiService = new OpenAiService();
  const appService = AppService.getInstance();
  const queueService = RateLimitedQueueService.getInstance();

  const reviewHandler = new ReviewHandler(configService, openAiService, queueService);
  const summaryHandler = new SummaryHandler(configService, openAiService, queueService);

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened', // TODO This should be removed for production
      'pull_request.labeled'

    ],
    async (context) => {
      await appService.init(context);

      await summaryHandler.handle(context);
      await reviewHandler.handle(context);
    }
  );

  const chatPullRequestReviewHandler = new PullRequestChatHandler(
    configService,
    openAiService,
    appService,
    queueService
  );

  const chatDiscussionHandler = new DiscussionChatHandler(configService, openAiService, appService, queueService);

  const chatIssueHandler = new IssueChatHandler(configService, openAiService, appService, queueService);

  app.on(['pull_request_review_comment.created', 'pull_request_review_comment.edited'], async (context) => {
    await appService.init(context);

    chatPullRequestReviewHandler.handle(context);
  });

  app.on(['issue_comment.created', 'issue_comment.edited'], async (context) => {
    await appService.init(context);

    chatIssueHandler.handle(context);
  });

  app.on(['discussion_comment.created', 'discussion_comment.edited'], async (context) => {
    await appService.init(context);

    chatDiscussionHandler.handle(context);
  });
};
