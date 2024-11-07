import { SupportedModel, Tone } from '~common/enums';

type Ignore = Record<'title' | 'branch' | 'label', Array<string>>;

type Chat = { enabled: boolean };

type Review = {
  enabled: boolean;
  ignore: Ignore;
};

type Summary = {
  enabled: boolean;
  ignore: Ignore;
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
