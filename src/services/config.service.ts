import { Context } from 'probot';
import { defaultDrGitHubConfig } from '~common/consts';
import { DrGitHubConfig } from '~common/types';
import { appConfig } from '~configs';
import { InvalidConfigError } from '~errors';
import { decodeBase64ToText, getFileFromRepo, getGitHubRepoVariable, mergeConfig } from '~helpers';

export class ConfigService {
  constructor() {}

  async getApiKey(context: Context): Promise<string> {
    const {
      data: { value: apiKey }
    } = await getGitHubRepoVariable(appConfig.openAi.apiKeyName, context);

    return apiKey;
  }

  async getConfig(context: Context): Promise<DrGitHubConfig> {
    try {
      const { owner, repo } = context.repo();
      const response = await getFileFromRepo(owner, repo, context);

      const userConfig: DrGitHubConfig =
        !Array.isArray(response.data) && response.data.type === 'file' && response.data.content
          ? JSON.parse(decodeBase64ToText(response.data.content))
          : {};

      if (!this.validateUserConfig(userConfig)) {
        throw new InvalidConfigError();
      }

      return mergeConfig(defaultDrGitHubConfig, userConfig);
    } catch (error: any) {
      if (error instanceof InvalidConfigError) {
        throw error;
      }

      return defaultDrGitHubConfig;
    }
  }

  private validateUserConfig(userConfig: DrGitHubConfig): boolean {
    // TODO Validate user defined config file

    return true;
  }
}
