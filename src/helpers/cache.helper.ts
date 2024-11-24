import { CacheKey } from '~common/types';

export const getUserContributorsCacheKey = (apiKey: string): CacheKey => `user/${apiKey}:contributors`;

export const getUserConfigCacheKey = (apiKey: string): CacheKey => `user/${apiKey}:config`;

export const getUserApiKeyCacheKey = (owner: string, repo: string): CacheKey => `user/${owner}/${repo}:key`;
