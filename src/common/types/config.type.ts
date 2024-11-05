import { SupportedOpenAiModel } from '~common/enums';

export type Config = {
  openAiModel: SupportedOpenAiModel;
  branches: string[];
  run: 'branches' | 'labels';
  autoReply: boolean;
};
