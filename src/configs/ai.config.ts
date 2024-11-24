import { SupportedModel } from '~common/enums';

export const aiConfig = {
  // TODO maxTpm should be handled dynamically
  maxTpm: 200000,
  topP: {
    review: 0.1,
    summary: 0.3,
    diagram: 0.3,
    walkthrough: 0.3
  },
  model: {
    inlineComment: SupportedModel.GPT_3_5_TURBO,
    comment: SupportedModel.GPT_3_5_TURBO,
    incrementalReview: SupportedModel.GPT_4_O_MINI,
    review: SupportedModel.GPT_4_TURBO,
    summary: SupportedModel.GPT_3_5_TURBO,
    walkthrough: SupportedModel.GPT_4_TURBO,
    diagram: SupportedModel.GPT_4
  }
} as const;
