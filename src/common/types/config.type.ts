import { SupportedModel } from '~common/enums';

type ReviewIgnore = Record<'title' | 'label', Array<string>>;

type Chat = { enabled: boolean };

type Review = {
  enabled: boolean;
  ignore: ReviewIgnore;
};

type Summary = {
  enabled: boolean;
};

export type Config = {
  conventions: string;
  model: SupportedModel;
  branches: string[];
  review: Review;
  chat: Chat;
  summary: Summary;
};
