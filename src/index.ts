import { Probot } from 'probot';
import { CodeReviewHandler, ConversationalChatHandler, SummaryHandler } from '~handlers';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';

export default (app: Probot): void => {
  const commentService = new CommentService();
  const configService = new ConfigService();
  const templateService = new TemplateService();
  const openAiService = new OpenAiService();
  const appService = new AppService();

  const codeReviewHandler = new CodeReviewHandler(
    commentService,
    configService,
    templateService,
    openAiService,
    appService
  );
  const summaryHandler = new SummaryHandler(commentService, configService, templateService, openAiService, appService);

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened', // TODO This should be removed for production
      'pull_request.labeled'

    ],
    (context) => Promise.all([summaryHandler.handle(context), codeReviewHandler.handle(context)])
  );

  const conversationalChatHandler = new ConversationalChatHandler(
    commentService,
    configService,
    templateService,
    openAiService,
    appService
  );

  app.on(['pull_request_review_comment.created', 'pull_request_review_comment.edited'], (context) =>
    conversationalChatHandler.handle(context)
  );
};
