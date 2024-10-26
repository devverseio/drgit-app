import { OpenAiModel } from '~common/enums';
import { DrGitHubConfig } from '~common/types';

export const defaultDrGitHubConfig: DrGitHubConfig = {
  conventions: '',
  openAiModel: OpenAiModel.GPT_4_O_MINI,
  branches: [],
  run: 'branches'
};
