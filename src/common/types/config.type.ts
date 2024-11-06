import { SupportedOpenAiModel } from '~common/enums';

type ReviewIgnore = Record<'title' | 'label', Array<string>>;

type Review = {
  enabled: boolean;
  autoReply: boolean;
  ignore: ReviewIgnore;
};

export type Config = {
  conventions: string;
  openAiModel: SupportedOpenAiModel;
  branches: string[];
  review: Review;
};
