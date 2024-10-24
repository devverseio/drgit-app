import { Context } from 'probot';
import { defaultDrGitHubConfig } from '~common/consts';
import { InternalErrorCode } from '~common/enums';
import { DrGitHubConfig, FileItem, ReturnData } from '~common/types';
import { appConfig } from '~configs';
import { mergeConfig } from './dr.helper';

export const getPullRequestLabels = (context: Context<'pull_request'>) => {
  return context.payload.pull_request.labels;
};

export const getGitHubRepoVariable = async (variableName: string, { octokit, payload }: Context<'pull_request'>) => {
  return octokit.actions.getRepoVariable({
    owner: payload.repository.owner.login,
    repo: payload.repository.name,
    name: variableName
  });
};

export const getDrGitHubConfig = async (context: Context<'pull_request'>): Promise<DrGitHubConfig> => {
  try {
    const { owner, repo } = context.repo();
    const response = await context.octokit.repos.getContent({
      owner: owner,
      repo: repo,
      path: appConfig.drGitHubConfigFileName
    });
    let userConfig;

    if (!Array.isArray(response.data)) {
      if (response.data.type === 'file') {
        const fileContent = response.data.content;

        if (fileContent) {
          const decodedContent = Buffer.from(fileContent, 'base64').toString('utf8');
          console.log('File content:', JSON.parse(decodedContent));
          userConfig = JSON.parse(decodedContent);
        }
      }
    }

    return mergeConfig(defaultDrGitHubConfig, userConfig);
  } catch {
    return defaultDrGitHubConfig;
  }
};

export const getPullRequestFilesContent = async (context: Context<'pull_request'>): Promise<ReturnData<FileItem[]>> => {
  try {
    const contents: FileItem[] = [];

    const { owner, name } = context.payload.repository;
    const { sha } = context.payload.pull_request.head;

    const files = await context.octokit.pulls.listFiles({
      owner: owner.login,
      repo: name,
      pull_number: context.payload.pull_request.number
    });

    for (const file of files.data) {
      try {
        const fileContent = await context.octokit.repos.getContent({
          owner: owner.login,
          repo: name,
          path: file.filename,
          ref: sha
        });

        if (fileContent.data && 'content' in fileContent.data) {
          const content = Buffer.from(fileContent.data.content, 'base64').toString('utf-8');

          if (content) {
            contents.push({
              name: file.filename,
              path: file.raw_url,
              content
            });
          }
        }
      } catch (error: any) {
        return {
          hasError: true,
          errorMessage: error.message,
          errorCode: InternalErrorCode.GET_FILE_CONTENT,
          stackTrace: error instanceof Error ? error.stack : undefined
        };
      }
    }

    return { data: contents, hasError: false };
  } catch (error: any) {
    return {
      hasError: true,
      errorMessage: error.message,
      errorCode: InternalErrorCode.GET_FILE_CONTENT,
      stackTrace: error instanceof Error ? error.stack : undefined
    };
  }
};
