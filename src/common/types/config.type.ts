import { SupportedModel, Tone } from '~common/enums';

type Ignore = Record<'title' | 'branch' | 'label', Array<string>>;

type StopOn = Record<'closed' | 'merged' | 'locked', boolean>;

type Profile = 'chill' | 'assertive';

type PullRequest = {
  enabled: boolean;
  stopOn: StopOn;
  ignore: Ignore;
};

type Writing = { profile: Profile; tone: Tone };

type Chat = PullRequest & Writing & { forceMention: boolean };

type Review = PullRequest & Writing & {};

type Summary = PullRequest & Writing & {};

export type Config = {
  model: SupportedModel;
  review: Review;
  chat: Chat;
  summary: Summary;
  language: string;
  earlyAccess: boolean;
};
