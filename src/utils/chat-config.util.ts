import { Context } from 'probot';
import { Config } from '~common/types';
import { isDiscussion, isDiscussionComment, isPullRequestReviewComment } from '~helpers';

type EventfulContext = Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>;

export class ChatConfig {
  static getChatAuto(
    context: EventfulContext,
    config: Config
  ): Config['chat']['auto']['discussions' | 'issues' | 'pull-requests'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat['auto'].discussions;
    } else if (isPullRequestReviewComment(context.payload)) {
      return config.chat['auto']['pull-requests'];
    } else {
      return context.payload.issue.pull_request ? config.chat['auto']['pull-requests'] : config.chat['auto'].issues;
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
    } else if (isPullRequestReviewComment(context.payload)) {
      return config.chat['stop-on']['pull-requests'].locked;
    } else {
      return (
        context.payload.issue.pull_request ? config.chat['stop-on']['pull-requests'] : config.chat['stop-on'].issues
      ).locked;
    }
  }

  static getChatStopOnClosed(
    context: EventfulContext,
    config: Config
  ): Config['chat']['stop-on']['discussions' | 'issues' | 'pull-requests']['closed'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat['stop-on'].discussions.closed;
    } else if (isPullRequestReviewComment(context.payload)) {
      return config.chat['stop-on']['pull-requests'].closed;
    } else {
      return (
        context.payload.issue.pull_request ? config.chat['stop-on']['pull-requests'] : config.chat['stop-on'].issues
      ).closed;
    }
  }

  static getChatAllow(
    context: EventfulContext,
    config: Config
  ): Config['chat']['allow']['discussions' | 'issues' | 'pull-requests'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat.allow.discussions;
    } else if (isPullRequestReviewComment(context.payload)) {
      return config.chat.allow['pull-requests'];
    } else {
      return context.payload.issue.pull_request ? config.chat.allow['pull-requests'] : config.chat.allow.issues;
    }
  }

  static getChatIgnoreTitle(
    context: EventfulContext,
    config: Config
  ): Config['chat']['ignore']['discussions' | 'issues' | 'pull-requests']['titles'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat.ignore.discussions.titles;
    }

    if (isPullRequestReviewComment(context.payload)) {
      return config.chat.ignore['pull-requests'].titles;
    }

    return config.chat.ignore.issues.titles;
  }

  static getChatIgnoreBranch(
    context: EventfulContext,
    config: Config
  ): Config['chat']['ignore']['pull-requests']['branches'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return [];
    }

    if (isPullRequestReviewComment(context.payload)) {
      return config.chat.ignore['pull-requests'].branches;
    }

    return context.payload.issue.pull_request ? config.chat.ignore['pull-requests'].branches : [];
  }

  static getChatIgnoreLabel(
    context: EventfulContext,
    config: Config
  ): Config['chat']['ignore']['pull-requests' | 'issues']['labels'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return [];
    }

    if (isPullRequestReviewComment(context.payload)) {
      return config.chat.ignore['pull-requests'].labels;
    }

    return (context.payload.issue.pull_request ? config.chat.ignore['pull-requests'] : config.chat.ignore.issues)
      .labels;
  }

  static getChatStopOnDraft(
    context: EventfulContext,
    config: Config
  ): Config['chat']['stop-on']['pull-requests' | 'issues']['draft'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return false;
    } else if (isPullRequestReviewComment(context.payload)) {
      return config.chat['stop-on']['pull-requests'].draft;
    } else {
      const { issue } = context.payload;

      return (issue.pull_request ? config.chat['stop-on']['pull-requests'] : config.chat['stop-on'].issues).draft;
    }
  }

  static getChatStopOnMerged(
    context: EventfulContext,
    config: Config
  ): Config['chat']['stop-on']['pull-requests']['merged'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return false;
    } else if (isPullRequestReviewComment(context.payload)) {
      return config.chat['stop-on']['pull-requests'].merged;
    } else {
      const { issue } = context.payload;

      if (issue.pull_request) {
        return config.chat['stop-on']['pull-requests'].merged;
      }

      return false;
    }
  }

  static getChatEnabled(
    context: EventfulContext,
    config: Config
  ): Config['chat']['enabled']['discussions' | 'issues' | 'pull-requests'] {
    if (isDiscussionComment(context.payload) || isDiscussion(context.payload)) {
      return config.chat.enabled.discussions;
    } else if (isPullRequestReviewComment(context.payload)) {
      return config.chat.enabled['pull-requests'];
    } else {
      const { issue } = context.payload;

      if (issue.pull_request) {
        return config.chat.enabled['pull-requests'];
      }

      return config.chat.enabled.issues;
    }
  }
}
