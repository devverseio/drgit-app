import _ from 'lodash';
import { Context } from 'probot';
import { defaultConfig } from '~common/consts';
import { Config } from '~common/types';
import { appConfig } from '~configs';
import { InternalError, InvalidConfigError } from '~errors';
import { decodeBase64ToText, parseYaml } from '~helpers';
import { configSchema } from '~schemas';
import { GitHubService } from './comment.service';

export class ConfigService {
  private static instance: ConfigService;

  private constructor(private githubService: GitHubService) {}

  public static getInstance(githubService: GitHubService): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService(githubService);
    }

    return ConfigService.instance;
  }

  async getApiKey(context: Context): Promise<string> {
    const {
      data: { value: apiKey }
    } = await this.githubService.getGitHubRepoVariable(appConfig.openAiApiKeyName, context);

    return apiKey;
  }

  async getConfig(context: Context): Promise<Config> {
    try {
      const { owner, repo } = context.repo();
      const response = await this.githubService.getFileFromRepo(owner, repo, context);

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
