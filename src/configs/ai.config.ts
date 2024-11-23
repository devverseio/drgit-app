import { SupportedModel } from '~common/enums';

export const aiConfig = {
  // TODO maxTpm should be handled dynamically
  maxTpm: 200000,
  reviewTopP: 0.1,
  summaryTopP: 0.3,
  diagramTopP: 0.3,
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
