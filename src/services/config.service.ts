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
      } = await GitHubService.getGitHubRepoVariable(appConfig.drGitApiKeyName, context);

      if (!apiKey) {
        throw new InvalidApiKeyError('Invalid Dr. Git API key', Severity.ERROR);
      }

      return apiKey;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      // Octokit throws RequestError if fails, but we need to check the status only because the error is not an instance of RequestError
      if (error.status) {
        if (error.status === 404) {
          throw new InvalidApiKeyError('Invalid Dr. Git API key', Severity.ERROR, error);
        }
      }

      throw error;
    }
  }

  async getConfig(context: Context<'pull_request'>): Promise<Config> {
    for (const path of appConfig.configFileNames) {
      try {
        const { data } = await GitHubService.getFileFromRepo(context, context.payload.repository.default_branch, path);

        if ('content' in data) {
          const userConfig = parseYaml(decodeBase64ToText(data.content));

          if (!this.isUserConfigValid(userConfig)) {
            throw new InvalidConfigError('Invalid configuration file');
          }

          return _.merge(defaultConfig, userConfig);
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (error: any) {
        // Octokit throws RequestError if fails, but we need to check the status only because the error is not an instance of RequestError
        if (error.status === 404) {
          if (path === appConfig.configFileNames[appConfig.configFileNames.length - 1]) {
            return defaultConfig; // No config file found
          }

          continue; // File not found, try the next possible path
        }

        throw new InvalidConfigError('Invalid configuration file', Severity.ERROR, error);
      }
    }

    return defaultConfig; // No config file found
  }

  isUserConfigValid(userConfig: unknown): userConfig is Config {
    const result = configSchema.safeParse(userConfig);

    return result.success;
  }
}
