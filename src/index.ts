import { Probot } from 'probot';
import { ChatHandler, CodeReviewHandler, SummaryHandler } from '~handlers';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';

export default (app: Probot): void => {
  const commentService = new CommentService();
  const configService = new ConfigService();
  const templateService = new TemplateService();
  const openAiService = new OpenAiService();
  const appService = AppService.getInstance();

  const codeReviewHandler = new CodeReviewHandler(commentService, configService, templateService, openAiService);
  const summaryHandler = new SummaryHandler(commentService, configService, templateService, openAiService);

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
      await codeReviewHandler.handle(context);
    }
  );

  const chatHandler = new ChatHandler(commentService, configService, templateService, openAiService, appService);

  app.on(['pull_request_review_comment.created', 'pull_request_review_comment.edited'], async (context) => {
    await appService.init(context);

    chatHandler.handle(context);
  });
};
