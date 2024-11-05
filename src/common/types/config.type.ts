import { SupportedOpenAiModel } from '~common/enums';

type Review = {
  enabled: boolean;
  autoReply: boolean;
};

export type Config = {
  conventions: string;
  openAiModel: SupportedOpenAiModel;
  branches: string[];
  run: 'branches' | 'labels';
  review: Review;
};
