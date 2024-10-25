import { Context, Probot } from 'probot';
import { defaultDrGitHubConfig } from '~common/consts';
import { DrGitHubConfig } from '~common/types';
import { appConfig } from '~configs';
import { getFileFromRepo, getGitHubRepoVariable, mergeConfig } from '~helpers';

export class ConfigService {
  constructor(private app: Probot) {}

  async getApiKey(context: Context) {
    const {
      data: { value: apiKey }
    } = await getGitHubRepoVariable(appConfig.openAi.apiKeyName, context);

    return apiKey;
  }

  async getConfig(context: Context) {
    try {
      const { owner, repo } = context.repo();
      const response = await getFileFromRepo(owner, repo, context);

      const userConfig: DrGitHubConfig =
        !Array.isArray(response.data) && response.data.type === 'file' && response.data.content
          ? JSON.parse(Buffer.from(response.data.content, 'base64').toString('utf8'))
          : {};

      // TODO Validate user defined config file

      return mergeConfig(defaultDrGitHubConfig, userConfig);
    } catch {
      return defaultDrGitHubConfig;
    }
  }
}
