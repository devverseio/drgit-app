export const cacheConfig = {
  // TODO TTL should be variable based on the repo activity
  ttl: 60 * 60 * 24, // Cache for 24 hours
  key: {
    userContributors: `user/${String}:contributors`,
    userConfig: `user/${String}:config`,
    userApiKey: `user/${String}/${String}:key`
  }
} as const;
