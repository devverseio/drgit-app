import { SupportedOpenAiModel } from '~common/enums';

type ReviewIgnore = Record<'title' | 'label', Array<string>>;

type Chat = { enabled: boolean };

type Review = {
  enabled: boolean;
  ignore: ReviewIgnore;
};

export type Config = {
  conventions: string;
  openAiModel: SupportedOpenAiModel;
  branches: string[];
  review: Review;
  chat: Chat;
};
