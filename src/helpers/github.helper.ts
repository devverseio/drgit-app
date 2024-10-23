import { merge } from 'lodash';
import { Context } from 'probot';
import { DrGitHubConfig, FileItem, PrContext } from '~common/types';
import { appConfig } from '~configs';

const defaultConfig: DrGitHubConfig = {
  conventions: '',
  openAiModel: 'gpt-4o-mini',
  branches: [],
  run: 'branches'
};

const mergeConfig = <T extends DrGitHubConfig>(defaultConfig: T, userConfig: T): T => {
  return merge<T, T>(defaultConfig, userConfig);
};

export const getDrGitHubLabels = (context: Context<PrContext>) => {
  const pullRequest = context.payload.pull_request;

  return pullRequest.labels;
};

export const getGitHubRepoVariable = async (variableName: string, { octokit, payload }: Context<PrContext>) => {
  return octokit.actions.getRepoVariable({
    owner: payload.repository.owner.login,
    repo: payload.repository.name,
    name: variableName
  });
};

export const getDrGitHubConfig = async (context: Context<PrContext>): Promise<DrGitHubConfig> => {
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

    return mergeConfig(defaultConfig, userConfig);
  } catch (err) {
    console.log('Error fetching DrGitHub config: ', err);
    return defaultConfig;
  }
};

export const getPullRequestFilesContent = async (context: Context<PrContext>) => {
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
      } catch (error) {
        console.error(`Error fetching content for file ${file.filename}: `, error);
      }
    }

    return contents;
  } catch (err) {
    console.log('Error fetching content for files: ', err);

    return [];
  }
};
