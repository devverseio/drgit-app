import { Context } from 'probot';
import { InternalErrorCode } from '~common/enums';
import { FileItem, ReturnData } from '~common/types';
import { appConfig } from '~configs';
import { handleReturnData, handleReturnError } from './error.helper';

export const getGitHubRepoVariable = (variableName: string, { octokit, payload }: Context<'pull_request'>) => {
  return octokit.actions.getRepoVariable({
    owner: payload.repository.owner.login,
    repo: payload.repository.name,
    name: variableName
  });
};

export const getFileFromRepo = (owner: string, repo: string, { octokit }: Context<'pull_request'>) => {
  return octokit.repos.getContent({
    owner: owner,
    repo: repo,
    path: appConfig.github.configFileName
  });
};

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

export const getPullRequestFilesContent = async (context: Context<'pull_request'>): Promise<ReturnData<FileItem[]>> => {
  try {
    const { owner, name } = context.payload.repository;
    const { sha } = context.payload.pull_request.head;

    const files = await context.octokit.pulls.listFiles({
      owner: owner.login,
      repo: name,
      pull_number: context.payload.pull_request.number
    });

    const filePromises = files.data.map(async (file) => {
      try {
        const fileContent = await context.octokit.repos.getContent({
          owner: owner.login,
          repo: name,
          path: file.filename,
          ref: sha
        });

        if (fileContent.data && 'content' in fileContent.data) {
          const content: FileItem = {
            content: Buffer.from(fileContent.data.content, 'base64').toString('utf-8'),
            name: file.filename,
            path: file.raw_url
          };

          return content;
        }

        return null;
      } catch (error: any) {
        throw new Error(`Failed to get content for file: ${file.filename}, error: ${error.message}`);
      }
    });

    const contents = (await Promise.all(filePromises)).filter(Boolean) as FileItem[];

    return handleReturnData(contents);
  } catch (error: any) {
    return handleReturnError(error, InternalErrorCode.GET_FILE_CONTENT);
  }
};
