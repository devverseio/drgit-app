import { SupportedModel } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  conventions: '',
  model: SupportedModel.GPT_4_O_MINI,
  branches: [],
  run: 'branches',
  autoReply: true,
  summary: {
    enabled: true
  }
};
