import { Context } from 'probot';
import { envs } from '~common/consts';
import { Handler } from '~common/interfaces';
import { CacheService } from '~services';

export class installationHandler implements Handler<'installation'> {
  constructor(private readonly cacheService: CacheService) {}

  async handle(context: Context<'installation'>, apiKey: string): Promise<void> {
    if (context.payload.installation.app_id !== Number(envs.probot.appId)) {
      return;
    }

    const { owner, repo } = context.repo();

    await this.cacheService.delete(`github/${apiKey}:contributors`);
    await this.cacheService.delete(`github/${apiKey}:config`);
    await this.cacheService.delete(`github/${owner}/${repo}:key`);
    // Delete all user specific keys here
  }
}
