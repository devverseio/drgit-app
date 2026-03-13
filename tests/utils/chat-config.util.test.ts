/* eslint-disable @typescript-eslint/no-explicit-any */
import { Config } from '../../src/common/types';
import { SystemError } from '../../src/errors';
import { ChatConfig } from '../../src/utils';

describe('ChatConfig', () => {
  it('should return discussion chat configuration when context is a discussion comment', () => {
    const context = { payload: { comment: {}, discussion: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('discussionConfig');
  });

  it('should throw SystemError when context is unhandled', () => {
    const context = { payload: {} } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    expect(() => ChatConfig.getChatAuto(context, config)).toThrow(SystemError);
  });

  it('should return pull-request chat configuration when context is an inline comment', () => {
    const context = { payload: { comment: {}, pull_request: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('prConfig');
  });

  it('should return pull request chat configuration when context is a pull request comment', () => {
    const context = { payload: { comment: {}, issue: {}, pull_request: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('prConfig');
  });

  it('should return issue chat configuration when context is an issue comment', () => {
    const context = { payload: { comment: {}, issue: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('issueConfig');
  });

  it('should return pull request chat configuration when context is a pull request comment', () => {
    const context = { payload: { comment: {}, pull_request: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('prConfig');
  });

  it('should return discussion chat configuration when context is a discussion', () => {
    const context = { payload: { discussion: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('discussionConfig');
  });

  it('should return empty array for ignored branches when context is not a pull request', () => {
    const context = { payload: { comment: {}, issue: {} } } as any;
    const config = {
      chat: {
        ignore: {
          'pull-requests': {
            branches: ['branch1', 'branch2']
          }
        }
      }
    } as Config;
    const result = ChatConfig.getChatIgnoreBranch(context, config);
    expect(result).toEqual([]);
  });

  it('should return issue chat configuration when context is an issue comment', () => {
    const context = { payload: { comment: {}, issue: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('issueConfig');
  });

  it('should return false for stop-on-draft when context is a discussion comment', () => {
    const context = { payload: { comment: {}, discussion: {} } } as any;
    const config = {
      chat: {
        'stop-on': {
          issues: { draft: true },
          'pull-requests': { draft: true }
        }
      }
    } as Config;
    const result = ChatConfig.getChatStopOnDraft(context, config);
    expect(result).toBe(false);
  });

  it('should return false for stop-on-merged when context is an issue comment', () => {
    const context = { payload: { comment: {}, issue: {} } } as any;
    const config = {
      chat: {
        'stop-on': {
          'pull-requests': {
            merged: true
          }
        }
      }
    } as Config;
    const result = ChatConfig.getChatStopOnMerged(context, config);
    expect(result).toBe(false);
  });

  it('should return issue chat configuration when context is an issue comment', () => {
    const context = { payload: { comment: {}, issue: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('issueConfig');
  });

  it('should throw SystemError with message "Unhandled case" when context is unrecognized', () => {
    const context = { payload: {} } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    expect(() => ChatConfig.getChatAuto(context, config)).toThrow(SystemError);
    expect(() => ChatConfig.getChatAuto(context, config)).toThrow('Unhandled case');
  });

  it('should return pull-request chat configuration when context is an inline comment', () => {
    const context = { payload: { comment: {}, pull_request: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        }
      }
    } as Config;
    const result = ChatConfig.getChatAuto(context, config);
    expect(result).toBe('prConfig');
  });

  it('should throw SystemError when context is unhandled', () => {
    const context = { payload: { unknown: {} } } as any;
    const config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        },
        ignore: {
          discussions: { categories: [], titles: [] },
          'pull-requests': { branches: [], labels: [] },
          issues: { labels: [], titles: [] }
        },
        'stop-on': {
          discussions: { locked: false, closed: false },
          issues: { locked: false, draft: false },
          'pull-requests': { locked: false, closed: false, draft: false, merged: false }
        },
        allow: {
          discussions: true,
          issues: true,
          'pull-requests': true
        },
        enabled: {
          discussions: true,
          issues: true,
          'pull-requests': true
        }
      }
    } as Config;
    expect(() => ChatConfig.getChatAuto(context, config)).toThrow(SystemError);
  });

  it('should return correct chat configuration based on context payload type', () => {
    const contextDiscussion = { payload: { comment: {}, discussion: {} } } as any;
    const contextInlineComment = { payload: { comment: {}, pull_request: {} } } as any;
    const contextIssue = { payload: { issue: {} } } as any;
    const config: Config = {
      chat: {
        auto: {
          discussions: 'discussionConfig',
          issues: 'issueConfig',
          'pull-requests': 'prConfig'
        },
        'stop-on': {
          discussions: { locked: true, closed: false },
          issues: { locked: false, draft: true, closed: true },
          'pull-requests': { locked: false, draft: false, merged: true, closed: false }
        },
        allow: {
          discussions: true,
          issues: false,
          'pull-requests': true
        },
        ignore: {
          discussions: { categories: ['cat1'], titles: ['title1'] },
          issues: { labels: ['label1'], titles: ['title2'] },
          'pull-requests': { branches: ['branch1'], labels: ['label2'], titles: ['title3'] }
        },
        enabled: {
          discussions: true,
          issues: false,
          'pull-requests': true
        }
      }
    };

    expect(ChatConfig.getChatAuto(contextDiscussion, config)).toBe('discussionConfig');
    expect(ChatConfig.getChatAuto(contextInlineComment, config)).toBe('prConfig');
    expect(ChatConfig.getChatAuto(contextIssue, config)).toBe('issueConfig');

    expect(ChatConfig.getChatStopOnLocked(contextDiscussion, config)).toBe(true);
    expect(ChatConfig.getChatStopOnLocked(contextInlineComment, config)).toBe(false);
    expect(ChatConfig.getChatStopOnLocked(contextIssue, config)).toBe(false);

    expect(ChatConfig.getChatStopOnClosed(contextDiscussion, config)).toBe(false);
    expect(ChatConfig.getChatStopOnClosed(contextInlineComment, config)).toBe(false);
    expect(ChatConfig.getChatStopOnClosed(contextIssue, config)).toBe(true); // fixed: reads .closed not .locked

    expect(ChatConfig.getChatAllow(contextDiscussion, config)).toBe(true);
    expect(ChatConfig.getChatAllow(contextInlineComment, config)).toBe(true);
    expect(ChatConfig.getChatAllow(contextIssue, config)).toBe(false);

    expect(ChatConfig.getChatIgnoreTitle(contextDiscussion, config)).toEqual(['title1']);
    expect(ChatConfig.getChatIgnoreTitle(contextInlineComment, config)).toEqual(['title3']);
    expect(ChatConfig.getChatIgnoreTitle(contextIssue, config)).toEqual(['title2']);

    expect(ChatConfig.getChatIgnoreBranch(contextDiscussion, config)).toEqual([]);
    expect(ChatConfig.getChatIgnoreBranch(contextInlineComment, config)).toEqual(['branch1']);

    expect(ChatConfig.getChatIgnoreLabel(contextDiscussion, config)).toEqual([]);
    expect(ChatConfig.getChatIgnoreLabel(contextInlineComment, config)).toEqual(['label2']);
    expect(ChatConfig.getChatIgnoreLabel(contextIssue, config)).toEqual(['label1']);

    expect(ChatConfig.getChatStopOnDraft(contextDiscussion, config)).toBe(false);
    expect(ChatConfig.getChatStopOnDraft(contextInlineComment, config)).toBe(false);
    expect(ChatConfig.getChatStopOnDraft(contextIssue, config)).toBe(true);

    expect(ChatConfig.getChatStopOnMerged(contextDiscussion, config)).toBe(false);
    expect(ChatConfig.getChatStopOnMerged(contextInlineComment, config)).toBe(true);

    expect(ChatConfig.getChatEnabled(contextDiscussion, config)).toBe(true);
    expect(ChatConfig.getChatEnabled(contextInlineComment, config)).toBe(true);
    expect(ChatConfig.getChatEnabled(contextIssue, config)).toBe(false);
  });
});
