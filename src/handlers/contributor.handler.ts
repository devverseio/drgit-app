import { User } from '@octokit/webhooks-types';
import { Context } from 'probot';
import { Handler } from '~common/interfaces';
import { CacheKey } from '~common/types';
import { cacheConfig } from '~configs';
import { SystemError } from '~errors';
import { getUserContributorsCacheKey } from '~helpers';
import { CacheService, GitHubService, QueueService } from '~services';

export class ContributorHandler implements Handler<'member'> {
  constructor(
    private readonly cacheService: CacheService,
    private readonly queueService: QueueService
  ) {}

  async handle(context: Context<'member'>, apiKey: string): Promise<void> {
    const { action, member } = context.payload;
    const contributorsCacheKey = getUserContributorsCacheKey(apiKey);

    const cachedContributors = await this.cacheService.get<User[]>(contributorsCacheKey);

    if (!cachedContributors) {
      await this.cacheContributors(context, contributorsCacheKey);

      return;
    }

    await this.updateContributors(contributorsCacheKey, cachedContributors, action, member);
  }

  async safeCacheContributors(context: Context, apiKey: string): Promise<void> {
    const contributorsCacheKey = getUserContributorsCacheKey(apiKey);
    const cachedContributors = await this.cacheService.get<User[]>(contributorsCacheKey);

    if (!cachedContributors) {
      await this.cacheContributors(context, contributorsCacheKey);

      return;
    }
  }

  private async cacheContributors(context: Context, cacheKey: CacheKey): Promise<void> {
    const contributors = await this.queueService.schedule(() => GitHubService.getContributors(context));
    const { repo } = context.repo();

    if (contributors.length >= 500) {
      throw new SystemError(`Too many contributors in ${repo}`);
    }

    await this.cacheService.set(cacheKey, contributors, cacheConfig.ttl);
  }

  private updateContributors(cacheKey: CacheKey, contributors: User[], action: string, member: User): Promise<User[]> {
    let modifiedContributes: User[] = [];

    if (action === 'removed') {
      modifiedContributes = contributors.filter(({ login }) => login !== member.login);
    } else {
      modifiedContributes = [...contributors, member];
    }

    return this.cacheService.set(cacheKey, modifiedContributes, cacheConfig.ttl);
  }
}
