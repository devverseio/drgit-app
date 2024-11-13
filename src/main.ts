import { Probot } from 'probot';
import {
  ChatDiscussionHandler,
  ChatIssueHandler,
  ChatPullRequestReviewHandler,
  ReviewHandler,
  SummaryHandler
} from '~handlers';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';

export default (app: Probot): void => {
  const commentService = new CommentService();
  const configService = new ConfigService();
  const templateService = new TemplateService();
  const openAiService = new OpenAiService();
  const appService = AppService.getInstance();

  const reviewHandler = new ReviewHandler(commentService, configService, templateService, openAiService);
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
      await reviewHandler.handle(context);
    }
  );

  const chatPullRequestReviewHandler = new ChatPullRequestReviewHandler(
    commentService,
    configService,
    templateService,
    openAiService,
    appService
  );

  const chatDiscussionHandler = new ChatDiscussionHandler(
    commentService,
    configService,
    templateService,
    openAiService,
    appService
  );

  const chatIssueHandler = new ChatIssueHandler(
    commentService,
    configService,
    templateService,
    openAiService,
    appService
  );

  app.on(['pull_request_review_comment.created', 'pull_request_review_comment.edited'], async (context) => {
    await appService.init(context);

    chatPullRequestReviewHandler.handle(context);
  });

  app.on(['issue_comment.created', 'issue_comment.edited'], async (context) => {
    // TODO Implement the chat feature
    await appService.init(context);

    chatIssueHandler.handle(context);
  });

  app.on(['discussion_comment.created', 'discussion_comment.edited'], async (context) => {
    // TODO Implement the chat feature
    await appService.init(context);

    chatDiscussionHandler.handle(context);
  });
};
