import _ from 'lodash';
import { Context } from 'probot';
import { defaultConfig } from '~common/consts';
import { Config } from '~common/types';
import { appConfig } from '~configs';
import { InvalidConfigError } from '~errors';
import { decodeBase64ToText, isInvalidConfigError, parseYaml } from '~helpers';
import { configSchema } from '~schemas';
import { GitHubService } from './github.service';

export class ConfigService {
  private static instance: ConfigService;

  private constructor() {}

  public static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }

    return ConfigService.instance;
  }

  async getApiKey(context: Context): Promise<string> {
    const {
      data: { value: apiKey }
    } = await GitHubService.getGitHubRepoVariable(appConfig.drGitHubApiKeyName, context);

    return apiKey;
  }

  async getConfig(context: Context): Promise<Config> {
    try {
      const { owner, repo } = context.repo();
      const response = await GitHubService.getFileFromRepo(owner, repo, context);

      if (response.status !== 200) {
        return defaultConfig;
      }

      if (Array.isArray(response.data) || response.data.type !== 'file' || !response.data.content) {
        throw new InvalidConfigError('Invalid configuration file');
      }

      const userConfig = parseYaml(decodeBase64ToText(response.data.content));

      if (!this.isUserConfigValid(userConfig)) {
        throw new InvalidConfigError('Invalid configuration file');
      }

      return _.merge(defaultConfig, userConfig);
    } catch (error: unknown) {
      if (isInvalidConfigError(error)) {
        throw error;
      }

      return defaultConfig;
    }
  }

  isUserConfigValid(userConfig: unknown): userConfig is Config {
    const result = configSchema.safeParse(userConfig);

    return result.success;
  }
}
