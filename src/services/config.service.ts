import { Context } from 'probot';
import { defaultConfig } from '~common/consts';
import { Config } from '~common/types';
import { appConfig } from '~configs';
import { InvalidConfigError } from '~errors';
import { decodeBase64ToText, getFileFromRepo, getGitHubRepoVariable, mergeConfig, readYaml } from '~helpers';

export class ConfigService {
  constructor() {}

  async getApiKey(context: Context): Promise<string> {
    const {
      data: { value: apiKey }
    } = await getGitHubRepoVariable(appConfig.openAiApiKeyName, context);

    return apiKey;
  }

  async getConfig(context: Context): Promise<Config> {
    try {
      const { owner, repo } = context.repo();
      const response = await getFileFromRepo(owner, repo, context);

      const userConfig: Config =
        !Array.isArray(response.data) && response.data.type === 'file' && response.data.content
          ? readYaml(decodeBase64ToText(response.data.content))
          : defaultConfig;

      if (!this.validateUserConfig(userConfig)) {
        throw new InvalidConfigError();
      }

      return mergeConfig(defaultConfig, userConfig);
    } catch (error: unknown) {
      if (error instanceof InvalidConfigError) {
        throw error;
      }

      return defaultConfig;
    }
  }

  private validateUserConfig(_userConfig: Config): boolean {
    // TODO Validate user defined config file

    return true;
  }
}
