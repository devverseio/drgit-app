import { Profile, Severity, Tone } from '~common/enums';
import { Config } from '~common/types';

export const defaultConfig: Config = {
  review: {
    enabled: true,
    ignore: { 'pull-requests': { labels: [], titles: [], branches: [] } },
    'stop-on': { 'pull-requests': { closed: true, locked: false, merged: true, draft: true } },
    tone: Tone.INFORMAL,
    tools: {
      profile: Profile.ASSERTIVE
    },
    allow: {
      'pull-requests': { always: [], never: [], 'contributors-only': false, 'authors-only': false }
    },
    'path-based-instructions': []
  },
  summary: {
    enabled: true,
    ignore: {
      'pull-requests': {
        labels: [],
        titles: [],
        branches: []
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
        never: [],
        'contributors-only': false,
        'authors-only': false
      }
    }
  },
  diagram: {
    enabled: true,
    ignore: {
      'pull-requests': {
        labels: [],
        titles: [],
        branches: []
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
        never: [],
        'contributors-only': false,
        'authors-only': false
      }
    }
  },
  walkthrough: {
    enabled: true,
    ignore: {
      'pull-requests': {
        labels: [],
        titles: [],
        branches: []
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
        never: [],
        'contributors-only': false,
        'authors-only': false
      }
    }
  },
  chat: {
    enabled: { 'pull-requests': true, discussions: true, issues: true },
    ignore: {
      'pull-requests': { labels: [], titles: [], branches: [] },
      discussions: { titles: [], categories: [] },
      issues: { labels: [], titles: [] }
    },
    'stop-on': {
      'pull-requests': { closed: true, locked: false, merged: true, draft: true },
      discussions: { closed: true, locked: false },
      issues: { closed: true, locked: false, draft: true }
    },
    auto: {
      'pull-requests': true,
      discussions: true,
      issues: true
    },
    tone: Tone.INFORMAL,
    allow: {
      'pull-requests': {
        always: [],
        never: [],
        'contributors-only': false,
        'authors-only': false
      },
      discussions: {
        always: [],
        never: [],
        'contributors-only': false,
        'authors-only': false
      },
      issues: {
        always: [],
        never: [],
        'contributors-only': false,
        'authors-only': false
      }
    }
  },
  debug: {
    enabled: false,
    integrations: {
      email: {
        enabled: false,
        severities: [Severity.ERROR],
        owners: []
      }
    }
  },
  language: 'English (United States)',
  'early-access': {
    enabled: false
  }
};
