import { SupportedOpenAiModel, Tone } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  conventions: '',
  openAiModel: SupportedOpenAiModel.GPT_4_O_MINI,
  branches: [],
  run: 'branches',
  autoReply: true,
  tone: Tone.INFORMAL,
  language: 'English (United States)'
};
