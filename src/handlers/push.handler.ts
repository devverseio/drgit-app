import { Context } from 'probot';
import { Handler } from '~common/interfaces';
import { appConfig } from '~configs';
import { getUserConfigCacheKey } from '~helpers';
import { CacheService, ConfigService } from '~services';

export class PushHandler implements Handler<'push'> {
  constructor(
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService
  ) {}

  async handle(context: Context<'push'>, apiKey: string): Promise<void> {
    const { commits } = context.payload;
    const modifiedFiles = new Set(commits.flatMap((commit) => commit.modified));
    const hasConfigModified = appConfig.configFileNames.some((configFile) => modifiedFiles.has(configFile));

    if (!hasConfigModified) {
      return;
    }

    await this.cacheService.delete(getUserConfigCacheKey(apiKey));
    await this.configService.getConfig(context, apiKey);
  }
}
