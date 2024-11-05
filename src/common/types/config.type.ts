import { SupportedModel } from '~common/enums';

export type Config = {
  conventions: string;
  model: SupportedModel;
  branches: string[];
  run: 'branches' | 'labels';
  autoReply: boolean;
};
