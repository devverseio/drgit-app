import { SupportedModel, Tone } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  model: SupportedModel.GPT_4_O_MINI,
  review: {
    enabled: true,
    ignore: { label: [], title: [], branch: [] },
    stopOn: { closed: true, locked: false, merged: true }
  },
  summary: {
    enabled: true,
    ignore: { label: [], title: [], branch: [] },
    stopOn: { closed: true, locked: false, merged: true }
  },
  chat: {
    enabled: true,
    ignore: { label: [], title: [], branch: [] },
    stopOn: { closed: true, locked: false, merged: true },
    forceMention: true
  },
  language: 'English (United States)',
  tone: Tone.INFORMAL,
  earlyAccess: false
};
