import { SupportedModel } from '~common/enums';

type Summary = {
  enabled: boolean;
};

export type Config = {
  conventions: string;
  model: SupportedModel;
  branches: string[];
  run: 'branches' | 'labels';
  autoReply: boolean;
  summary: Summary;
};
