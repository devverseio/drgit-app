import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import {
  Discussion,
  DiscussionCommentCreatedEvent,
  Issue,
  IssueComment,
  Label,
  PullRequestReviewComment
} from '@octokit/webhooks-types';
import { Context } from 'probot';
import { Config } from '~common/types';
import { isDiscussion, isDiscussionComment, isPullRequestComment, isPullRequestReviewComment } from '~helpers';
import { AppService, CacheService, GitHubService, QueueService } from '~services';
import { ChatConfig } from './chat-config.util';

export class ChatSkipConditions {
  constructor(
    private readonly context: Context<
      'issue_comment' | 'discussion_comment' | 'pull_request_review_comment' | 'issues' | 'discussion'
    >,
    private readonly config: Config,
    private readonly appService: AppService,
    private readonly cacheService: CacheService,
    private readonly queueService: QueueService,
    private readonly apiKey: string
  ) {}

  async shouldSkip(): Promise<boolean> {
    const skipChecks = [
      this.isDisabled(),
      this.isBot(),
      !this.isAutoReplied(),
      this.isCategoryIgnored(),
      this.isTitleIgnored(),
      this.isClosed(),
      this.isLocked(),
      this.isUserIgnored(),
      this.isLabelIgnored(),
      this.isBranchIgnored(),
      this.isDraft(),
      this.isMerged(),
      this.isContributorOnly(),
      this.isAuthorOnly()
    ];

    return (await Promise.all(skipChecks)).some(Boolean);
  }

  private async isContributorOnly(): Promise<boolean> {
    const { 'contributors-only': contributorsOnly, always } = ChatConfig.getChatAllow(this.context, this.config);

    if (contributorsOnly) {
      const contributors = await this.cacheService.get<
        RestEndpointMethodTypes['repos']['listContributors']['response']['data']
      >(`github/${this.apiKey}:contributors`);

      if (!contributors) {
        return true;
      }

      const { sender } = this.context.payload;

      return (
        !contributors.some((contributor) => contributor?.login?.toLowerCase() === sender.login.toLowerCase()) &&
        !always.some((allowedUser) => allowedUser.toLowerCase() === sender.login.toLowerCase()) // user isn't a contributor, but is always allowed
      );
    }

    return false;
  }

  private isAuthorOnly(): boolean {
    const { 'authors-only': authorsOnly, always } = ChatConfig.getChatAllow(this.context, this.config);

    if (authorsOnly) {
      let owner;
      if (isPullRequestReviewComment(this.context.payload) || isPullRequestComment(this.context.payload)) {
        owner = this.context.pullRequest();
      } else {
        owner = this.context.issue();
      }

      const { sender } = this.context.payload;

      return (
        sender.login.toLowerCase() === owner &&
        !always.some((allowedUser) => allowedUser.toLowerCase() === sender.login.toLowerCase())
      ); // user isn't the author, but is always allowed
    }

    return false;
  }

  private isBot(): boolean {
    return this.context.isBot;
  }

  private isDisabled(): boolean {
    return !ChatConfig.getChatEnabled(this.context, this.config);
  }

  private isAutoReplied(): boolean {
    let comment:
      | IssueComment
      | PullRequestReviewComment
      | DiscussionCommentCreatedEvent['comment']
      | Discussion
      | Issue;
    if ('comment' in this.context.payload) {
      comment = this.context.payload.comment;
    } else if ('discussion' in this.context.payload) {
      comment = this.context.payload.discussion;
    } else {
      comment = this.context.payload.issue;
    }

    const slug = this.appService.getAppSlug();

    return ChatConfig.getChatAuto(this.context, this.config) || (!!comment.body && comment.body.includes(`@${slug}`));
  }

  private isCategoryIgnored(): boolean {
    if (isDiscussionComment(this.context.payload)) {
      const { category } = this.context.payload.discussion;

      return ChatConfig.getChatIgnoreCategory(this.config).some((ignored) =>
        category.slug.toLowerCase().includes(ignored.toLowerCase())
      );
    }

    return false;
  }

  private isTitleIgnored(): boolean {
    const title = this.getTitle();

    return ChatConfig.getChatIgnoreTitle(this.context, this.config).some((ignored) =>
      title.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private isLocked(): boolean {
    const locked = this.getLocked();

    return ChatConfig.getChatStopOnLocked(this.context, this.config) && locked;
  }

  private isClosed(): boolean {
    const closed = this.getClosed();

    return ChatConfig.getChatStopOnClosed(this.context, this.config) && closed;
  }

  private isUserIgnored(): boolean {
    let comment:
      | IssueComment
      | PullRequestReviewComment
      | DiscussionCommentCreatedEvent['comment']
      | Discussion
      | Issue;
    if ('comment' in this.context.payload) {
      comment = this.context.payload.comment;
    } else if ('discussion' in this.context.payload) {
      comment = this.context.payload.discussion;
    } else {
      comment = this.context.payload.issue;
    }

    const user = comment.user.login.toLowerCase();
    const { always, never } = ChatConfig.getChatAllow(this.context, this.config);

    if (!!always.length && always.includes(user)) {
      return false;
    }

    return never.includes(user);
  }

  private isLabelIgnored(): boolean {
    const labels = this.getLabels();

    return ChatConfig.getChatIgnoreLabel(this.context, this.config).some((ignored) =>
      labels.some((label) => label.name.toLowerCase().includes(ignored))
    );
  }

  private async isBranchIgnored(): Promise<boolean> {
    const branchName = await this.getBranchName();

    return (
      !!branchName &&
      ChatConfig.getChatIgnoreBranch(this.context, this.config).some((ignored) => ignored === branchName.toLowerCase())
    );
  }

  private isDraft(): boolean {
    const draft = this.getDraft();

    return ChatConfig.getChatStopOnDraft(this.context, this.config) && draft;
  }

  private async isMerged(): Promise<boolean> {
    const merged = await this.getMerged();

    return ChatConfig.getChatStopOnMerged(this.context, this.config) && merged;
  }

  private getTitle(): string {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return this.context.payload.discussion.title;
    }

    if (isPullRequestReviewComment(this.context.payload)) {
      return this.context.payload.pull_request.title;
    }

    return this.context.payload.issue.title;
  }

  private getLocked(): boolean {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return this.context.payload.discussion.locked;
    }

    if (isPullRequestReviewComment(this.context.payload)) {
      return this.context.payload.pull_request.locked;
    }

    return !!this.context.payload.issue.locked;
  }

  private getClosed(): boolean {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return this.context.payload.discussion.state !== 'open';
    }

    if (isPullRequestReviewComment(this.context.payload)) {
      return this.context.payload.pull_request.state === 'closed';
    }

    return this.context.payload.issue.state === 'closed';
  }

  private getLabels(): Label[] {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return [];
    } else if (isPullRequestReviewComment(this.context.payload)) {
      return this.context.payload.pull_request.labels;
    } else {
      return this.context.payload.issue.labels ?? [];
    }
  }

  private async getBranchName(): Promise<string | null> {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return null;
    } else if (isPullRequestReviewComment(this.context.payload)) {
      return this.context.payload.pull_request.head.ref;
    } else {
      const { issue } = this.context.payload;

      if (!issue.pull_request?.url) {
        return null;
      }

      const pullRequest = await this.queueService.schedule(() =>
        GitHubService.get<RestEndpointMethodTypes['pulls']['get']['response']['data']>(
          this.context,
          issue.pull_request!.url!
        )
      );

      return pullRequest.data.head.ref;
    }
  }

  private getDraft(): boolean {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return false;
    } else if (isPullRequestReviewComment(this.context.payload)) {
      return !!this.context.payload.pull_request.draft;
    } else {
      return !!this.context.payload.issue.draft;
    }
  }

  private async getMerged(): Promise<boolean> {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return false;
    } else if (isPullRequestReviewComment(this.context.payload)) {
      return !!this.context.payload.pull_request.merged_at;
    } else {
      const { issue } = this.context.payload;

      if (!issue.pull_request?.url) {
        return false;
      }

      const pullRequest = await this.queueService.schedule(() =>
        GitHubService.get<RestEndpointMethodTypes['pulls']['get']['response']['data']>(
          this.context,
          issue.pull_request!.url!
        )
      );

      return pullRequest.data.merged;
    }
  }
}
