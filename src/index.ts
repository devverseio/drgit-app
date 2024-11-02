import { Probot } from 'probot';
import { CodeReviewHandler, ConversationalChatHandler } from '~handlers';
import { CommentService, ConfigService, OpenAiService, TemplateService } from '~services';

export default (app: Probot): void => {
  const commentService = new CommentService();
  const configService = new ConfigService();
  const templateService = new TemplateService();
  const openAiService = new OpenAiService();
  const codeReviewHandler = new CodeReviewHandler(commentService, configService, templateService, openAiService);

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened', // TODO This should be removed for production
      'pull_request.labeled'

    ],
    async (context) => {
      await codeReviewHandler.handle(context);
    }
  );

  app.on(['pull_request_review_comment.created', 'pull_request_review_comment.edited'], async (context) => {
    const commentService = new CommentService();
    const configService = new ConfigService();
    const templateService = new TemplateService();
    const openAiService = new OpenAiService();
    const codeReviewHandler = new ConversationalChatHandler(
      commentService,
      configService,
      templateService,
      openAiService
    );

    await codeReviewHandler.handle(context);
  });
};
