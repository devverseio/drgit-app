import { Probot } from 'probot';
import {
  DiscussionChatHandler,
  IssueChatHandler,
  PullRequestChatHandler,
  ReviewHandler,
  SummaryHandler
} from '~handlers';
import { AppService, ConfigService, GitHubService, OpenAiService, TemplateService } from '~services';

export default (app: Probot): void => {
  const githubService = GitHubService.getInstance();
  const configService = ConfigService.getInstance(githubService);
  const templateService = TemplateService.getInstance();
  const openAiService = new OpenAiService();
  const appService = AppService.getInstance();

  const reviewHandler = new ReviewHandler(githubService, configService, templateService, openAiService);
  const summaryHandler = new SummaryHandler(githubService, configService, templateService, openAiService);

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
    githubService,
    configService,
    templateService,
    openAiService,
    appService
  );

  const chatDiscussionHandler = new DiscussionChatHandler(
    githubService,
    configService,
    templateService,
    openAiService,
    appService
  );

  const chatIssueHandler = new IssueChatHandler(
    githubService,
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
    await appService.init(context);

    chatIssueHandler.handle(context);
  });

  app.on(['discussion_comment.created', 'discussion_comment.edited'], async (context) => {
    await appService.init(context);

    chatDiscussionHandler.handle(context);
  });
};
