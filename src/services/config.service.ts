import _ from 'lodash';
import { Context } from 'probot';
import { defaultConfig } from '~common/consts';
import { Severity } from '~common/enums';
import { Config } from '~common/types';
import { appConfig } from '~configs';
import { InvalidApiKeyError, InvalidConfigError } from '~errors';
import { decodeBase64ToText, parseYaml } from '~helpers';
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
    try {
      const {
        data: { value: apiKey }
      } = await GitHubService.getGitHubRepoVariable(appConfig.drGitHubApiKeyName, context);

      if (!apiKey) {
        throw new InvalidApiKeyError('Invalid Dr. GitHub API key', Severity.ERROR);
      }

      return apiKey;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      // Octokit throws RequestError if fails, but we need to check the status only because the error is not an instance of RequestError
      if (error.status) {
        if (error.status === 404) {
          throw new InvalidApiKeyError('Invalid Dr. GitHub API key', Severity.ERROR, error);
        }
      }

      throw error;
    }
  }

  async getConfig(context: Context): Promise<Config> {
    try {
      const { owner, repo } = context.repo();
      const response = await GitHubService.getFileFromRepo(owner, repo, context);

      if (Array.isArray(response.data) || response.data.type !== 'file' || !response.data.content) {
        throw new InvalidConfigError('Invalid configuration file');
      }

      const userConfig = parseYaml(decodeBase64ToText(response.data.content));

      if (!this.isUserConfigValid(userConfig)) {
        throw new InvalidConfigError('Invalid configuration file');
      }

      return _.merge(defaultConfig, userConfig);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      // Octokit throws RequestError if fails, but we need to check the status only because the error is not an instance of RequestError
      if (error.status) {
        if (error.status === 404) {
          return defaultConfig;
        }
      }

      throw error;
    }
  }

  isUserConfigValid(userConfig: unknown): userConfig is Config {
    const result = configSchema.safeParse(userConfig);

    return result.success;
  }
}
