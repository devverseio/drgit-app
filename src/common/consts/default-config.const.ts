import { SupportedModel, Tone } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  model: SupportedModel.GPT_4_O_MINI,
  review: {
    enabled: true,
    ignore: { label: [], title: [], branch: [] }
  },
  summary: {
    enabled: true,
    ignore: { label: [], title: [], branch: [] }
  },
  chat: {
    enabled: true
  },
  language: 'English (United States)',
  tone: Tone.INFORMAL,
  earlyAccess: false
};
