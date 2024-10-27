import { OpenAiModel } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  conventions: '',
  openAiModel: OpenAiModel.GPT_4_O_MINI,
  branches: [],
  run: 'branches'
};
