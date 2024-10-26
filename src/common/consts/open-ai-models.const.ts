import { OpenAiModel } from '~common/enums';

export const openAiModels = [
  OpenAiModel.GPT_3_5_TURBO,
  OpenAiModel.GPT_4,
  OpenAiModel.GPT_4_O,
  OpenAiModel.GPT_4_O_MINI,
  OpenAiModel.GPT_4_TURBO
] as const;
