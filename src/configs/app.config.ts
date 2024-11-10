export const appConfig = {
  openAi: {
    apiKeyName: 'DR_GITHUB_OPEN_AI_API_KEY',
    // TODO maxTpm should be handled dynamically
    maxTpm: 200000,
    codeReviewTopP: 0.1,
    summaryTopP: 0.3
  },

  github: {
    // TODO Support `.drgithub.yaml` too
    configFileName: '.drgithub.yml'
  }
};
