import { SupportedModel, Tone } from '~common/enums';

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
  model: SupportedModel;
  branches: string[];
  review: Review;
  chat: Chat;
  summary: Summary;
  tone: Tone;
  language: string;
  earlyAccess: boolean;
};
