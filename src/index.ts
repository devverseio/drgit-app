import { Probot } from 'probot';
import { CodeReviewHandler } from '~handlers';
import { CommentService, ConfigService, TemplateService } from '~services';

export default (app: Probot) => {
  const commentService = new CommentService(app);
  const configService = new ConfigService(app);
  const templateService = new TemplateService();
  const codeReviewHandler = new CodeReviewHandler(commentService, configService, templateService);
  // const overallReviewHandler = new OverallReviewHandler(commentService, configService, templateService);

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened', // TODO This should be removed for production
      'pull_request.labeled'

    ],
    async (context) => {
      await codeReviewHandler.handle(context);

      // TODO Commented for now
      // await overallReviewHandler.handle(context)
    }
  );
};
