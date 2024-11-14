import { Probot } from 'probot';
import { ChatHandler, DiscussionChatHandler, InlineChatHandler, ReviewHandler, SummaryHandler } from '~handlers';
import { AppService, ConfigService, OpenAiService, RateLimitedQueueService } from '~services';

export default (app: Probot): void => {
  const configService = ConfigService.getInstance();
  const openAiService = OpenAiService.getInstance();
  const appService = AppService.getInstance();
  const queueService = RateLimitedQueueService.getInstance();

  const reviewHandler = new ReviewHandler(configService, openAiService, queueService);
  const summaryHandler = new SummaryHandler(configService, openAiService, queueService);

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened' // FIX This should be removed for production

    ],
    async (context) => {
      const apiKey = await configService.getApiKey(context);

      if (!apiKey) {
        // TODO Notify the user
        return;
      }

      await appService.init(context);

      await summaryHandler.handle(context);
      await reviewHandler.handle(context);
    }
  );

  const inlineChatHandler = new InlineChatHandler(configService, openAiService, appService, queueService);

  const chatDiscussionHandler = new DiscussionChatHandler(configService, openAiService, appService, queueService);

  const chatHandler = new ChatHandler(configService, openAiService, appService, queueService);

  app.on(
    [
      // Inline comments that occurs in PRs only
      'pull_request_review_comment.created'
    ],
    async (context) => {
      const apiKey = await configService.getApiKey(context);

      if (!apiKey) {
        // TODO Notify the user

        return;
      }

      await appService.init(context);

      await inlineChatHandler.handle(context);
    }
  );

  app.on(
    [
      'issue_comment.created'
    ],
    async (context) => {
      const apiKey = await configService.getApiKey(context);

      if (!apiKey) {
        // TODO Notify the user

        return;
      }

      await appService.init(context);

      await chatHandler.handle(context);
    }
  );

  app.on(
    [
      'discussion_comment.created'
    ],
    async (context) => {
      const apiKey = await configService.getApiKey(context);

      if (!apiKey) {
        // TODO Notify the user

        return;
      }

      await appService.init(context);

      await chatDiscussionHandler.handle(context);
    }
  );
};
