/* eslint-disable @typescript-eslint/no-explicit-any */
import { Context } from 'probot';
import { DeepPartial } from 'ts-essentials';
import { vi } from 'vitest';
import { Config } from '../../src/common/types';
import { SystemError } from '../../src/errors';
import { AppService, CacheService, QueueService } from '../../src/services';
import { ChatSkipConditions } from '../../src/utils';

const createMockServices = (
  context: DeepPartial<
    Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment' | 'issues' | 'discussion'>
  >,
  config: Config,
  apiKey: string
): ChatSkipConditions => {
  const appService = vi.mocked<AppService>({
    getAppSlug: vi.fn().mockReturnValue('testapp'),
    init: vi.fn(),
    ensureInitialized: vi.fn()
  });

  const cacheService = vi.mocked<CacheService>({
    get: vi.fn().mockResolvedValue([{ login: 'contributor' }])
  });

  const queueService = vi.mocked<QueueService>({
    schedule: vi.fn().mockResolvedValue({ data: { merged: false } })
  });

  return new ChatSkipConditions(context as any, config, appService, cacheService, queueService, apiKey);
};

describe('ChatSkipConditions', () => {
  it('should return true when any skip condition is met', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'testuser' },
        comment: { user: { login: 'lorem' }, body: 'Test comment' },
        issue: { title: 'lorem', state: 'open', locked: false, user: { login: 'author' } }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: {
          'pull-requests': {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          },
          discussions: {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          },
          issues: {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          }
        },
        enabled: { issues: true },
        auto: { issues: false },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: true, locked: true, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = await chatSkipConditions.shouldSkip();

    expect(result).toBe(true);
  });

  it('should return false when no skip conditions are met', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'testuser' },
        comment: { user: { login: 'lorem' }, body: 'Test comment' },
        issue: { title: 'lorem', state: 'open', locked: false, user: { login: 'author' } }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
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
        },
        enabled: { issues: true },
        auto: { issues: true },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: false, locked: false, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = await chatSkipConditions.shouldSkip();

    expect(result).toBe(false);
  });

  it('should return true when the sender is the author', () => {
    const context: DeepPartial<Context<'discussion'>> = {
      payload: {
        sender: { login: 'author' },
        discussion: { user: { login: 'author' } }
      },
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: {
          'pull-requests': {
            always: [],
            never: [],
            'contributors-only': false,
            'authors-only': true
          },
          discussions: {
            always: [],
            never: [],
            'contributors-only': false,
            'authors-only': true
          },
          issues: {
            always: [],
            never: [],
            'contributors-only': false,
            'authors-only': true
          }
        }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isAuthorOnly']();

    expect(result).toBe(true);
  });

  it('should return true when the title matches an ignored pattern', async () => {
    const context: DeepPartial<Context<'issues'>> = {
      payload: {
        issue: { title: 'Ignored Title', user: { login: 'author' } },
        sender: { login: 'testuser' }
      },
      isBot: false,
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        ignore: { issues: { titles: ['Ignored Title'], labels: [] } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isTitleIgnored']();

    expect(result).toBe(true);
  });

  it('should return true when discussion category is ignored', async () => {
    const context: DeepPartial<Context<'discussion'>> = {
      payload: {
        discussion: {
          category: { slug: 'ignored-category' },
          user: { login: 'author' }
        },
        sender: { login: 'testuser' }
      }
    };

    const config = {
      chat: {
        ignore: {
          discussions: {
            categories: ['ignored-category']
          }
        }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isCategoryIgnored']();

    expect(result).toBe(true);
  });

  it('should return false when the sender is a contributor', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'contributor' },
        comment: { body: 'Test comment' },
        issue: { state: 'open', locked: false, user: { login: 'author' } }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: {
          'pull-requests': {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          },
          discussions: {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          },
          issues: {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          }
        },
        enabled: { issues: true },
        auto: { issues: false },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: true, locked: true, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = await chatSkipConditions['isContributorOnly']();

    expect(result).toBe(false);
  });

  it('should return true if the comment body contains the app slug', () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        comment: { body: 'This is a comment mentioning @testapp' },
        sender: { login: 'testuser' },
        issue: { user: { login: 'lorem' }, title: 'lorem' }
      },
      isBot: false,
      pullRequest: vi.fn(),
      issue: vi.fn()
    };

    const config = {
      chat: {
        auto: { issues: true }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isAutoReplied']();

    expect(result).toBe(true);
  });

  it('should return true when chat is disabled in config', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'testuser' },
        comment: { body: 'Test comment' },
        issue: { state: 'open', locked: false, user: { login: 'author' } }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: { 'contributors-only': true, always: [], never: [] },
        enabled: { issues: false },
        auto: { issues: false },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: true, locked: true, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isDisabled']();

    expect(result).toBe(true);
  });

  it('should return false when branch name is undefined', async () => {
    const context: DeepPartial<Context<'issues'>> = {
      payload: {
        sender: { login: 'testuser' },
        issue: { pull_request: { url: undefined } }
      },
      isBot: false,
      pullRequest: vi.fn(),
      issue: vi.fn()
    };

    const config = {
      chat: {
        ignore: { 'pull-requests': { branches: ['main'] } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = await chatSkipConditions['isBranchIgnored']();

    expect(result).toBe(false);
  });

  it('should return true when context is locked and config stops on locked', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'testuser' },
        comment: { body: 'Test comment' },
        issue: { state: 'open', locked: true, user: { login: 'author' } }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: { 'contributors-only': false, always: [], never: [] },
        enabled: { issues: true },
        auto: { issues: false },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: false, locked: true, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = await chatSkipConditions['isLocked']();

    expect(result).toBe(true);
  });

  it('should return null when pull request URL is missing', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        issue: {
          pull_request: { url: undefined }
        }
      },
      pullRequest: vi.fn(),
      issue: vi.fn()
    };

    const config = {} as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const branchName = await chatSkipConditions['getBranchName']();

    expect(branchName).toBeNull();
  });

  it('should return true when contributors cache is missing', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'testuser' },
        comment: { user: { login: 'lorem' }, body: 'Test comment' },
        issue: { title: 'lorem', state: 'open', locked: false, user: { login: 'author' } }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: {
          'pull-requests': {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          },
          discussions: {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          },
          issues: {
            always: [],
            never: [],
            'contributors-only': true,
            'authors-only': false
          }
        },
        enabled: { issues: true },
        auto: { issues: false },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: true, locked: true, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = await chatSkipConditions.shouldSkip();

    expect(result).toBe(true);
  });

  it('should throw SystemError when payload type is unhandled in isAuthorOnly', () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'testuser' },

        unknownType: {}
      } as any,
      pullRequest: vi.fn(),
      issue: vi.fn()
    };

    const config = {
      chat: {
        allow: { 'authors-only': true, always: [] }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    expect(() => chatSkipConditions['isAuthorOnly']()).toThrow(SystemError);
  });

  it('should return false when the author is always allowed', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'alwaysAllowedUser' },
        comment: { user: { login: 'alwaysAllowedUser' } },
        issue: { title: 'lorem', user: { login: 'lorem' } }
      },
      isBot: false,
      pullRequest: vi.fn(),
      issue: vi.fn()
    };

    const config = {
      chat: {
        allow: {
          'pull-requests': {
            always: ['alwaysAllowedUser'],
            never: [],
            'contributors-only': false,
            'authors-only': false
          },
          discussions: {
            always: ['alwaysAllowedUser'],
            never: [],
            'contributors-only': false,
            'authors-only': false
          },
          issues: {
            always: ['alwaysAllowedUser'],
            never: [],
            'contributors-only': false,
            'authors-only': false
          }
        }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isUserIgnored']();

    expect(result).toBe(false);
  });

  it('should return false when comment body is missing and app slug is present and auto reply is disabled', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'testuser' },
        comment: { user: { login: 'lorem' }, body: '' },
        issue: { title: 'lorem', state: 'open', locked: false, user: { login: 'author' } }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: { 'contributors-only': true, always: [], never: [] },
        enabled: { issues: true },
        auto: {
          'pull-requests': false,
          discussions: false,
          issues: false
        },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: true, locked: true, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isAutoReplied']();

    expect(result).toBe(false);
  });

  it('should return true when a label matches an ignored pattern', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        comment: { body: '@testapp hey' },
        issue: {
          labels: [{ name: 'ignored-label' }, { name: 'another-label' }],
          state: 'open',
          locked: false,
          user: { login: 'author' }
        },
        sender: { login: 'testuser' }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: { 'contributors-only': false, always: [], never: [] },
        enabled: { issues: true },
        auto: { issues: false },
        ignore: { issues: { titles: [], labels: ['ignored-label'] } },
        'stop-on': { issues: { closed: true, locked: true, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = await chatSkipConditions['isLabelIgnored']();

    expect(result).toBe(true);
  });

  it('should return true when context is from a bot', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        sender: { login: 'testbot' },
        comment: { body: 'Test comment' },
        issue: { state: 'open', locked: false, user: { login: 'author' } }
      },
      isBot: true,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: { 'contributors-only': false, always: [], never: [] },
        enabled: { issues: true },
        auto: { issues: false },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: false, locked: false, draft: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isBot']();

    expect(result).toBe(true);
  });

  it('should return false when pull request URL is missing', async () => {
    const context: DeepPartial<Context<'issue_comment'>> = {
      payload: {
        issue: {
          pull_request: { url: undefined },
          state: 'open',
          locked: false,
          user: { login: 'author' }
        },
        sender: { login: 'testuser' }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: { 'contributors-only': true, always: [], never: [] },
        enabled: { issues: true },
        auto: { issues: false },
        ignore: { issues: { titles: [], labels: [] } },
        'stop-on': { issues: { closed: true, locked: true, draft: false, merged: true } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = await chatSkipConditions['getMerged']();

    expect(result).toBe(false);
  });

  it('should return true when context is a draft and config stops on draft', async () => {
    const context: DeepPartial<Context<'pull_request_review_comment'>> = {
      payload: {
        sender: { login: 'testuser' },
        pull_request: { draft: true },
        comment: { user: { login: 'lorem' } }
      },
      isBot: false,
      pullRequest: vi.fn().mockReturnValue({ owner: 'author' }),
      issue: vi.fn().mockReturnValue({ owner: 'author' })
    };

    const config = {
      chat: {
        allow: { 'contributors-only': false, always: [], never: [] },
        enabled: { 'pull-requests': true },
        auto: { 'pull-requests': false },
        ignore: { 'pull-requests': { titles: [], labels: [], branches: [] } },
        'stop-on': { 'pull-requests': { closed: false, locked: false, draft: true, merged: false } }
      }
    } as Config;

    const chatSkipConditions = createMockServices(context, config, 'apiKey');

    const result = chatSkipConditions['isDraft']();

    expect(result).toBe(true);
  });
});
