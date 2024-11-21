import { Context } from 'probot';
import { Handler } from '~common/interfaces';
import { appConfig } from '~configs';
import { CacheService, ConfigService } from '~services';

export class PushHandler implements Handler<'push'> {
  constructor(
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService
  ) {}

  async handle(context: Context<'push'>, apiKey: string): Promise<void> {
    const modifiedFiles = context.payload.commits.flatMap((commit) => commit.modified);

    const hasConfigModified = modifiedFiles.some((modifiedFile) => appConfig.configFileNames.includes(modifiedFile));

    if (!hasConfigModified) {
      return;
    }

    await this.cacheService.delete(`github/${apiKey}:config`);
    await this.configService.getConfig(context, apiKey);
  }
}
