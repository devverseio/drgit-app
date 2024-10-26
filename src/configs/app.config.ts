import { OpenAiModel } from '~common/enums';

export const appConfig = {
  openAi: {
    apiKeyName: 'DR_GITHUB_OPEN_AI_API_KEY',
    modelName: OpenAiModel.GPT_4_O_MINI,
    maxTpm: 200000
  },

  github: {
    labelName: 'dr-github',
    configFileName: 'dr-github.json'
  }
};
