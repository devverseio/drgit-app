import { SupportedOpenAiModel } from '~common/enums';

type Summary = {
  enabled: boolean;
};

export type Config = {
  conventions: string;
  openAiModel: SupportedOpenAiModel;
  branches: string[];
  run: 'branches' | 'labels';
  autoReply: boolean;
  summary: Summary;
};
