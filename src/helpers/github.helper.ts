import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context } from 'probot';
import { FileContent } from '~common/types';
import { appConfig } from '~configs';
import { GetFileContentError } from '~errors';
import { decodeBase64ToText } from './string.helper';

export const getGitHubRepoVariable = (
  variableName: string,
  context: Context<'pull_request'>
): Promise<RestEndpointMethodTypes['actions']['getRepoVariable']['response']> => {
  const { octokit, payload } = context;

  return octokit.actions.getRepoVariable({
    owner: payload.repository.owner.login,
    repo: payload.repository.name,
    name: variableName
  });
};

export const getFileFromRepo = (
  owner: string,
  repo: string,
  context: Context<'pull_request'>
): Promise<RestEndpointMethodTypes['repos']['getContent']['response']> => {
  const { octokit } = context;

  return octokit.repos.getContent({
    owner: owner,
    repo: repo,
    path: appConfig.github.configFileName
  });
};

export const getPullRequestFilesContent = async (context: Context<'pull_request'>): Promise<FileContent[]> => {
  try {
    const { owner, name } = context.payload.repository;
    const { sha } = context.payload.pull_request.head;

    const files = await context.octokit.pulls.listFiles({
      owner: owner.login,
      repo: name,
      pull_number: context.payload.pull_request.number
    });

    const filePromises = files.data.map(async (file) => {
      const content = await context.octokit.repos.getContent({
        owner: owner.login,
        repo: name,
        path: file.filename,
        ref: sha
      });

      if (content.data && 'content' in content.data) {
        const fileContent: FileContent = {
          content: decodeBase64ToText(content.data.content),
          name: file.filename,
          path: file.raw_url
        };

        return fileContent;
      }

      return null;
    });

    const contents = (await Promise.all(filePromises)).filter(Boolean) as FileContent[];

    return contents;
  } catch {
    throw new GetFileContentError();
  }
};
