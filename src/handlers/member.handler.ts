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
    const { action, member, repository } = context.payload;
    const contributorsCacheKey: CacheKey = `github/${apiKey}:contributors`;

    let contributors =
      await this.cacheService.get<RestEndpointMethodTypes['repos']['listContributors']['response']['data']>(
        contributorsCacheKey
      );

    if (!contributors) {
      contributors = await GitHubService.getContributors(context);

      if (contributors.length >= 500) {
        throw new SystemError(`Unhandled too many contributors in ${repository.name}`);
      }

      await this.cacheService.set(contributorsCacheKey, contributors, cacheConfig.ttl);

      return;
    }

    const updatedContributors =
      action === 'removed' ? contributors.filter(({ login }) => login !== member.login) : [...contributors, member];

    await this.cacheService.set(contributorsCacheKey, updatedContributors, cacheConfig.ttl);
  }
}
