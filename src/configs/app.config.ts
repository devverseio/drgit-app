import { SupportedOpenAiModel } from '~common/enums';

export const appConfig = {
  openAi: {
    apiKeyName: 'DR_GITHUB_OPEN_AI_API_KEY',
    modelName: SupportedOpenAiModel.GPT_4_O_MINI,
    maxTpm: 200000,
    topP: 0.1
  },

  github: {
    labelName: 'dr-github',
    configFileName: 'dr-github.json'
  }
};
