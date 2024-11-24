export const cacheConfig = {
  // TODO TTL should be variable based on the repo activity
  ttl: 60 * 60 * 24, // Cache for 24 hours
  key: {
    githubUserContributors: `github/${String}:contributors`,
    githubUserConfig: `github/${String}:config`,
    githubUserApiKey: `github/${String}/${String}:key`
  }
} as const;
