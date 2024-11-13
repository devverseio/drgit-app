import { SupportedModel } from '~common/enums';

export const aiConfig = {
  // TODO maxTpm should be handled dynamically
  maxTpm: 200000,
  reviewTopP: 0.1,
  summaryTopP: 0.3,
  model: SupportedModel.GPT_4_TURBO
};
