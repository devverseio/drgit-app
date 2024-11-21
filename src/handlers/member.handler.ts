import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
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

    const cachedContributors =
      await this.cacheService.get<RestEndpointMethodTypes['repos']['listContributors']['response']['data']>(
        contributorsCacheKey
      );

    if (!cachedContributors) {
      const contributors = await GitHubService.getContributors(context);

      if (contributors.length >= 500) {
        throw new SystemError(`Unhandled too many contributors in ${context.payload.repository.name}`);
      }

      await this.cacheService.set(contributorsCacheKey, contributors, cacheConfig.ttl);

      return;
    }

    if (action === 'removed') {
      const filteredCacheContributors = cachedContributors.filter((contributor) => contributor.login !== member.login);

      await this.cacheService.set(contributorsCacheKey, filteredCacheContributors, cacheConfig.ttl);
    } else {
      await this.cacheService.set(contributorsCacheKey, [...cachedContributors, member], cacheConfig.ttl);
    }
  }
}
