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

/*
export const getOldFileContent = async (
  context: Context<'pull_request'>,
  filePath: string
): Promise<FileItem | null> => {
  const { owner, repo } = context.repo();
  const pullRequestNumber = context.payload.pull_request.number;
  const pullRequest = await context.octokit.pulls.get({
    owner,
    repo,
    pull_number: pullRequestNumber
  });

  const baseSha = pullRequest.data.base.sha; // The base commit SHA

  try {
    const fileContent = await context.octokit.repos.getContent({
      owner,
      repo,
      path: filePath,
      ref: baseSha
    });
    if (fileContent.data && 'content' in fileContent.data) {
      const decodedContent = Buffer.from(fileContent.data.content, 'base64').toString('utf-8');
      console.log(`Old content of ${filePath}:`, decodedContent);
      return { name: filePath, path: fileContent.data.path, content: decodedContent };
    }
    return null;
  } catch (error) {
    console.error(`Error fetching old content for ${filePath}: `, error);
    return null;
  }
};
*/
