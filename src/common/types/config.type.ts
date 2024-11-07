import { SupportedModel, Tone } from '~common/enums';

type ReviewIgnore = Record<'title' | 'branch' | 'label', Array<string>>;

type Chat = { enabled: boolean };

type Review = {
  enabled: boolean;
  ignore: ReviewIgnore;
};

type Summary = {
  enabled: boolean;
};

export type Config = {
  model: SupportedModel;
  review: Review;
  chat: Chat;
  summary: Summary;
  tone: Tone;
  language: string;
  earlyAccess: boolean;
};
