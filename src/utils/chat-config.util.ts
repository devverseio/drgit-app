import { Context } from 'probot';
import { Config } from '~common/types';
import { SystemError } from '~errors';
import {
  isDiscussion,
  isDiscussionComment,
  isInlineComment,
  isIssue,
  isIssueComment,
  isPullRequestComment
} from '~helpers';

export type EventfulContext = Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>;

export class ChatConfig {
  static getChatAuto(
    context: EventfulContext,
    config: Config
  ): Config['chat']['auto']['discussions' | 'issues' | 'pull-requests'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat['auto'].discussions;
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat['auto']['pull-requests'];
    } else if (isIssue(context.payload) || isIssueComment(context.payload)) {
      return config.chat['auto'].issues;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatIgnoreCategory(config: Config): Config['chat']['ignore']['discussions']['categories'] {
    return config.chat.ignore.discussions.categories;
  }

  static getChatStopOnLocked(
    context: EventfulContext,
    config: Config
  ): Config['chat']['stop-on']['discussions' | 'issues' | 'pull-requests']['locked'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat['stop-on'].discussions.locked;
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat['stop-on']['pull-requests'].locked;
    } else if (isIssueComment(context.payload) || isIssue(context.payload)) {
      return config.chat['stop-on'].issues.locked;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatStopOnClosed(
    context: EventfulContext,
    config: Config
  ): Config['chat']['stop-on']['discussions' | 'issues' | 'pull-requests']['closed'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat['stop-on'].discussions.closed;
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat['stop-on']['pull-requests'].closed;
    } else if (isIssue(context.payload) || isIssueComment(context.payload)) {
      return config.chat['stop-on'].issues.locked;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatAllow(
    context: EventfulContext,
    config: Config
  ): Config['chat']['allow']['discussions' | 'issues' | 'pull-requests'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat.allow.discussions;
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat.allow['pull-requests'];
    } else if (isIssue(context.payload) || isIssueComment(context.payload)) {
      return config.chat.allow.issues;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatIgnoreTitle(
    context: EventfulContext,
    config: Config
  ): Config['chat']['ignore']['discussions' | 'issues' | 'pull-requests']['titles'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat.ignore.discussions.titles;
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat.ignore['pull-requests'].titles;
    } else if (isIssue(context.payload) || isIssueComment(context.payload)) {
      return config.chat.ignore.issues.titles;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatIgnoreBranch(
    context: EventfulContext,
    config: Config
  ): Config['chat']['ignore']['pull-requests']['branches'] {
    if (
      isDiscussionComment(context.payload) ||
      isDiscussion(context.payload) ||
      isIssue(context.payload) ||
      isIssueComment(context.payload)
    ) {
      return [];
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat.ignore['pull-requests'].branches;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatIgnoreLabel(
    context: EventfulContext,
    config: Config
  ): Config['chat']['ignore']['pull-requests' | 'issues']['labels'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return [];
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat.ignore['pull-requests'].labels;
    } else if (isIssue(context.payload) || isIssueComment(context.payload)) {
      return config.chat.ignore.issues.labels;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatStopOnDraft(
    context: EventfulContext,
    config: Config
  ): Config['chat']['stop-on']['pull-requests' | 'issues']['draft'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return false;
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat['stop-on']['pull-requests'].draft;
    } else if (isIssue(context.payload) || isIssueComment(context.payload)) {
      return config.chat['stop-on'].issues.draft;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatStopOnMerged(
    context: EventfulContext,
    config: Config
  ): Config['chat']['stop-on']['pull-requests']['merged'] {
    if (
      isDiscussionComment(context.payload) ||
      isDiscussion(context.payload) ||
      isIssue(context.payload) ||
      isIssueComment(context.payload)
    ) {
      return false;
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat['stop-on']['pull-requests'].merged;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  static getChatEnabled(
    context: EventfulContext,
    config: Config
  ): Config['chat']['enabled']['discussions' | 'issues' | 'pull-requests'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat.enabled.discussions;
    } else if (isInlineComment(context.payload) || isPullRequestComment(context.payload)) {
      return config.chat.enabled['pull-requests'];
    } else if (isIssue(context.payload) || isIssueComment(context.payload)) {
      return config.chat.enabled.issues;
    } else {
      throw new SystemError('Unhandled case');
    }
  }
}
