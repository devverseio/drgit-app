import { User } from '@octokit/webhooks-types';
import { Context } from 'probot';
import { Handler } from '~common/interfaces';
import { CacheKey } from '~common/types';
import { cacheConfig } from '~configs';
import { SystemError } from '~errors';
import { CacheService, GitHubService } from '~services';

export class MemberHandler implements Handler<'member'> {
  constructor(private readonly cacheService: CacheService) {}

  async handle(context: Context<'member'>, apiKey: string): Promise<void> {
    const { action, member } = context.payload;
    const contributorsCacheKey: CacheKey = `github/${apiKey}:contributors`;

    const cachedContributors = await this.cacheService.get<User[]>(contributorsCacheKey);

    if (!cachedContributors) {
      await this.cacheAndHandleContributors(context, contributorsCacheKey);

      return;
    }

    const updatedContributors = this.updateContributorsList(cachedContributors, action, member);

    await this.cacheService.set(contributorsCacheKey, updatedContributors, cacheConfig.ttl);
  }

  private async cacheAndHandleContributors(context: Context<'member'>, cacheKey: CacheKey): Promise<void> {
    const contributors = await GitHubService.getContributors(context);
    const { repository } = context.payload;

    if (contributors.length >= 500) {
      throw new SystemError(`Too many contributors in ${repository.name}`);
    }

    await this.cacheService.set(cacheKey, contributors, cacheConfig.ttl);
  }

  // Updates the contributors list based on the action type
  private updateContributorsList(contributors: User[], action: string, member: User): User[] {
    if (action === 'removed') {
      return contributors.filter(({ login }) => login !== member.login);
    }

    return [...contributors, member];
  }
}
