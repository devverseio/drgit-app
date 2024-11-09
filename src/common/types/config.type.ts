import { SupportedModel, Tone } from '~common/enums';

type Ignore = Record<'title' | 'branch' | 'label', Array<string>>;

type StopOn = Record<'closed' | 'merged' | 'locked', boolean>;

type Chat = { enabled: boolean; stopOn: StopOn };

type Review = {
  enabled: boolean;
  stopOn: StopOn;
  ignore: Ignore;
};

type Summary = {
  enabled: boolean;
  ignore: Ignore;
  stopOn: StopOn;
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
