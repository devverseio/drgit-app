import { Probot } from 'probot';
import { ChatHandler, ReviewHandler, SummaryHandler } from '~handlers';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';

export default (app: Probot): void => {
  const commentService = new CommentService();
  const configService = new ConfigService();
  const templateService = new TemplateService();
  const openAiService = OpenAiService.getInstance();
  const appService = AppService.getInstance();

  const reviewHandler = new ReviewHandler(commentService, configService, templateService, openAiService);
  const summaryHandler = new SummaryHandler(commentService, configService, templateService, openAiService);

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened', // FIX This should be removed for production
      'pull_request.labeled'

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

  const chatHandler = new ChatHandler(commentService, configService, templateService, openAiService, appService);

  app.on(['pull_request_review_comment.created', 'pull_request_review_comment.edited'], async (context) => {
    const apiKey = await configService.getApiKey(context);

    if (!apiKey) {
      // TODO Notify the user

      return;
    }

    await appService.init(context);

    await chatHandler.handle(context);
  });
};
