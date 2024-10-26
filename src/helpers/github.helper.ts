import { Context } from 'probot';
import { InternalErrorCode } from '~common/enums';
import { FileItem, ReturnData } from '~common/types';
import { appConfig } from '~configs';
import { handleReturnData, handleReturnError } from './error.helper';

export const getGitHubRepoVariable = (variableName: string, context: Context<'pull_request'>) => {
  const { octokit, payload } = context;

  return octokit.actions.getRepoVariable({
    owner: payload.repository.owner.login,
    repo: payload.repository.name,
    name: variableName
  });
};

export const getFileFromRepo = (owner: string, repo: string, context: Context<'pull_request'>) => {
  const { octokit } = context;

  return octokit.repos.getContent({
    owner: owner,
    repo: repo,
    path: appConfig.github.configFileName
  });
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
