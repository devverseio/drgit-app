import { SupportedOpenAiModel } from '~common/enums';

export type Config = {
  conventions: string;
  openAiModel: SupportedOpenAiModel;
  branches: string[];
  run: 'branches' | 'labels';
  autoReply: boolean;
  earlyAccess: boolean;
};
