import { Probot } from 'probot';
import { PullRequestHandler } from '~handlers';
import { CommentService, ConfigService } from '~services';

export default (app: Probot) => {
  const commentService = new CommentService(app);
  const configService = new ConfigService(app);
  const pullRequestHandler = new PullRequestHandler(commentService, configService);

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened', // TODO This should be removed for production
      'pull_request.labeled'

    ],
    async (context) => {
      await pullRequestHandler.handle(context);
    }
  );
};
