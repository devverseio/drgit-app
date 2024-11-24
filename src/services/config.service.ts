import { Context } from 'probot';
import { defaultConfig } from '~common/consts';
import { Severity } from '~common/enums';
import { CacheKey, Config } from '~common/types';
import { appConfig, cacheConfig } from '~configs';
import { UserError } from '~errors';
import { decodeBase64ToText, merge, parseYaml } from '~helpers';
import { configSchema } from '~schemas';
import { CacheService } from './cache.service';
import { GitHubService } from './github.service';
import { QueueService } from './queue.service';

export class ConfigService {
  private static instance: ConfigService;

  private constructor(
    private readonly cacheService: CacheService,
    private readonly queueService: QueueService
  ) {}

  public static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService(CacheService.getInstance(), QueueService.getInstance());
    }

    return ConfigService.instance;
  }

  async getApiKey(context: Context): Promise<string> {
    try {
      const { owner, repo } = context.repo();
      const apiKeyCacheKey: CacheKey = `github/${owner}/${repo}:key`;
      const cachedApiKey = await this.cacheService.get<string>(apiKeyCacheKey);

      if (cachedApiKey) {
        return cachedApiKey;
      }

      const {
        data: { value: apiKey }
      } = await this.queueService.schedule(() =>
        GitHubService.getGitHubRepoVariable(appConfig.drGitApiKeyName, context)
      );

      if (!apiKey) {
        throw new UserError('Invalid Dr. Git API key', Severity.ERROR);
      }

      return this.cacheService.set(apiKeyCacheKey, apiKey, cacheConfig.ttl);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      // Octokit throws RequestError if fails, but we need to check the status only because the error is not an instance of RequestError
      if (error.status) {
        if (error.status === 404) {
          throw new UserError('Invalid Dr. Git API key', Severity.ERROR, error);
        }
      }

      throw error;
    }
  }

  async getConfig(context: Context<'pull_request'>, apiKey: string): Promise<Config> {
    const configCacheKey: CacheKey = `github/${apiKey}:config`;
    const cachedConfig = await this.cacheService.get<Config>(configCacheKey);

    if (cachedConfig) {
      return cachedConfig;
    }

    for (const path of appConfig.configFileNames) {
      try {
        const { data } = await this.queueService.schedule(() =>
          GitHubService.getFileFromRepo(context, context.payload.repository.default_branch, path)
        );

        if ('content' in data) {
          const userConfig = parseYaml(decodeBase64ToText(data.content));

          if (!this.isUserConfigValid(userConfig)) {
            throw new UserError('Invalid configuration file');
          }

          return this.cacheService.set(configCacheKey, merge(defaultConfig, userConfig), cacheConfig.ttl);
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (error: any) {
        // Octokit throws RequestError if fails, but we need to check the status only because the error is not an instance of RequestError
        if (error.status) {
          if (error.status === 404) {
            if (path === appConfig.configFileNames[appConfig.configFileNames.length - 1]) {
              return this.cacheService.set(configCacheKey, defaultConfig, cacheConfig.ttl); // No config file found
            }

            continue; // File not found, try the next possible path
          }
        }

        throw new UserError('Invalid configuration file', Severity.ERROR, error);
      }
    }

    return this.cacheService.set(configCacheKey, defaultConfig, cacheConfig.ttl);
  }

  isUserConfigValid(userConfig: unknown): userConfig is Config {
    const result = configSchema.safeParse(userConfig);

    return result.success;
  }
}
