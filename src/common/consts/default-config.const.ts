import { SupportedOpenAiModel } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  conventions: '',
  openAiModel: SupportedOpenAiModel.GPT_4_O_MINI,
  branches: [],
  run: 'branches',
  review: {
    enabled: true,
    autoReply: true
  }
};
