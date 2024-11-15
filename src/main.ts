import { Context, Probot } from 'probot';
import { ChatHandler, ReviewHandler, SummaryHandler } from '~handlers';
import { AppService, ConfigService, OpenAiService, RateLimitedQueueService } from '~services';

export default (app: Probot): void => {
  const configService = ConfigService.getInstance();
  const openAiService = OpenAiService.getInstance();
  const appService = AppService.getInstance();
  const queueService = RateLimitedQueueService.getInstance();

  const reviewHandler = new ReviewHandler(configService, openAiService, queueService);
  const summaryHandler = new SummaryHandler(configService, openAiService, queueService);
  const chatHandler = new ChatHandler(configService, openAiService, appService, queueService);

  const handlePullRequestEvents = async (context: Context<'pull_request'>): Promise<void> => {
    const apiKey = await configService.getApiKey(context);

    if (!apiKey) {
      // TODO Notify the user
      return;
    }

    await appService.init(context);
    await summaryHandler.handle(context, apiKey);
    await reviewHandler.handle(context, apiKey);
  };

  const handleCommentEvents = async (
    context: Context<'pull_request_review_comment' | 'issue_comment' | 'discussion_comment'>
  ): Promise<void> => {
    const apiKey = await configService.getApiKey(context);

    if (!apiKey) {
      return;
    }

    await appService.init(context);
    await chatHandler.handle(context, apiKey);
  };

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened' // FIX This should be removed for production

    ],
    handlePullRequestEvents
  );

  app.on(
    [
      'pull_request_review_comment.created', // Inline comments that occurs in PRs only
      'issue_comment.created',
      'discussion_comment.created'

    ],
    handleCommentEvents
  );
};
