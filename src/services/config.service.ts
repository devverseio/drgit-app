import _ from 'lodash';
import { Context } from 'probot';
import { defaultConfig } from '~common/consts';
import { Config } from '~common/types';
import { appConfig } from '~configs';
import { InternalError, InvalidConfigError } from '~errors';
import { decodeBase64ToText, getFileFromRepo, getGitHubRepoVariable, parseYaml } from '~helpers';
import { configSchema } from '~schemas';

export class ConfigService {
  constructor() {}

  async getApiKey(context: Context): Promise<string> {
    const {
      data: { value: apiKey }
    } = await getGitHubRepoVariable(appConfig.drGitHubApiKeyName, context);

    return apiKey;
  }

  async getConfig(context: Context): Promise<Config> {
    try {
      const { owner, repo } = context.repo();
      const response = await getFileFromRepo(owner, repo, context);

      if (Array.isArray(response.data) || response.data.type !== 'file' || !response.data.content) {
        throw new InternalError('Cannot read the config file');
      }

      const userConfig = parseYaml(decodeBase64ToText(response.data.content));

      if (!this.isUserConfigValid(userConfig)) {
        throw new InvalidConfigError('Invalid configuration file');
      }

      return _.merge(defaultConfig, userConfig);
    } catch (error: unknown) {
      if (error instanceof InvalidConfigError) {
        throw error;
      }

      return defaultConfig;
    }
  }

  private isUserConfigValid(userConfig: unknown): userConfig is Config {
    const result = configSchema.safeParse(userConfig);

    return result.success;
  }
}
