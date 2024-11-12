import { Profile, SupportedModel, Tone } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  model: SupportedModel.GPT_4_O_MINI,
  review: {
    enabled: true,
    ignore: { label: [], title: [], branch: [] },
    'stop-on': { closed: true, locked: false, merged: true },
    tone: Tone.INFORMAL,
    tools: {
      profile: Profile.ASSERTIVE
    },
    allow: {
      always: [],
      never: []
    }
  },
  summary: {
    enabled: true,
    ignore: { label: [], title: [], branch: [] },
    'stop-on': { closed: true, locked: false, merged: true },
    tone: Tone.INFORMAL,
    allow: {
      always: [],
      never: []
    }
  },
  chat: {
    enabled: true,
    ignore: { label: [], title: [], branch: [] },
    'stop-on': { closed: true, locked: false, merged: true },
    auto: true,
    tone: Tone.INFORMAL,
    allow: {
      always: [],
      never: []
    }
  },
  language: 'English (United States)',
  'early-access': false
};
