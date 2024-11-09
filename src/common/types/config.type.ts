import { SupportedModel, Tone } from '~common/enums';

type Ignore = Record<'title' | 'branch' | 'label', Array<string>>;

type StopOn = Record<'closed' | 'merged' | 'locked', boolean>;

type PullRequest = {
  enabled: boolean;
  stopOn: StopOn;
  ignore: Ignore;
};

type Chat = PullRequest & { forceMention: boolean };

type Review = PullRequest & {};

type Summary = PullRequest & {};

export type Config = {
  model: SupportedModel;
  review: Review;
  chat: Chat;
  summary: Summary;
  tone: Tone;
  language: string;
  earlyAccess: boolean;
};
