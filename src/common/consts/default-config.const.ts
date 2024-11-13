import { Profile, Tone } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  review: {
    enabled: true,
    ignore: { 'pull-requests': { label: [], title: [], branch: [] } },
    'stop-on': { 'pull-requests': { closed: true, locked: false, merged: true, draft: true } },
    tone: Tone.INFORMAL,
    tools: {
      profile: Profile.ASSERTIVE
    },
    allow: {
      'pull-requests': { always: [], never: [] }
    }
  },
  summary: {
    enabled: true,
    ignore: {
      'pull-requests': {
        label: [],
        title: [],
        branch: []
      }
    },
    'stop-on': {
      'pull-requests': {
        closed: true,
        locked: false,
        merged: true,
        draft: true
      }
    },
    tone: Tone.INFORMAL,
    allow: {
      'pull-requests': {
        always: [],
        never: []
      }
    }
  },
  chat: {
    enabled: true,
    ignore: {
      'pull-requests': { label: [], title: [], branch: [] },
      discussions: { title: [], category: [] },
      issues: { label: [], title: [] }
    },
    'stop-on': {
      'pull-requests': { closed: true, locked: false, merged: true, draft: true },
      discussions: { closed: true, locked: false },
      issues: { closed: true, locked: false, draft: true }
    },
    auto: true,
    tone: Tone.INFORMAL,
    allow: {
      'pull-requests': {
        always: [],
        never: []
      },
      discussions: {
        always: [],
        never: []
      },
      issues: {
        always: [],
        never: []
      }
    },
    trigger: {
      discussions: true,
      reviews: true,
      issues: true
    }
  },
  language: 'English (United States)',
  'early-access': false
};
