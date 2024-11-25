import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Label } from '@octokit/webhooks-types';
import { Context } from 'probot';
import { Config } from '~common/types';
import { SystemError } from '~errors';
import {
  getUserContributorsCacheKey,
  isDiscussion,
  isDiscussionComment,
  isInlineComment,
  isIssue,
  isIssueComment,
  isPullRequestComment
} from '~helpers';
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
      >(getUserContributorsCacheKey(this.apiKey));

      if (!contributors) {
        return true;
      }

      const sender = this.context.payload.sender.login;

      return (
        !contributors.some((contributor) => contributor?.login?.toLowerCase() === sender.toLowerCase()) &&
        !always.some((allowedUser) => allowedUser.toLowerCase() === sender.toLowerCase()) // user isn't a contributor, but is always allowed
      );
    }

    return false;
  }

  private isAuthorOnly(): boolean {
    const { 'authors-only': authorsOnly, always } = ChatConfig.getChatAllow(this.context, this.config);

    if (authorsOnly) {
      let author: string;
      if (isInlineComment(this.context.payload) || isPullRequestComment(this.context.payload)) {
        author = this.context.pullRequest().owner;
      } else if (isIssueComment(this.context.payload) || isIssue(this.context.payload)) {
        author = this.context.issue().owner;
      } else if (isDiscussion(this.context.payload) || isDiscussionComment(this.context.payload)) {
        author = this.context.payload.discussion.user.login;
      } else {
        throw new SystemError('Unhandled case');
      }

      const sender = this.context.payload.sender.login.toLowerCase();

      return sender === author.toLowerCase() && !always.some((allowedUser) => allowedUser.toLowerCase() === sender); // user isn't the author, but is always allowed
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
    let commentBody: string;
    if (
      isInlineComment(this.context.payload) ||
      isPullRequestComment(this.context.payload) ||
      isIssueComment(this.context.payload) ||
      isDiscussionComment(this.context.payload)
    ) {
      commentBody = this.context.payload.comment.body;
    } else if (isIssue(this.context.payload)) {
      commentBody = this.context.payload.issue.body ?? '';
    } else if (isDiscussion(this.context.payload)) {
      commentBody = this.context.payload.discussion.body ?? '';
    } else {
      throw new SystemError('Unhandled case');
    }

    const slug = this.appService.getAppSlug();

    return ChatConfig.getChatAuto(this.context, this.config) || commentBody.includes(`@${slug}`);
  }

  private isCategoryIgnored(): boolean {
    if (isDiscussion(this.context.payload) || isDiscussionComment(this.context.payload)) {
      const categorySlug = this.context.payload.discussion.category.slug.toLowerCase();

      return ChatConfig.getChatIgnoreCategory(this.config).some((ignored) =>
        categorySlug.includes(ignored.toLowerCase())
      );
    }

    return false;
  }

  private isTitleIgnored(): boolean {
    const title = this.getTitle().toLowerCase();

    return ChatConfig.getChatIgnoreTitle(this.context, this.config).some((ignored) =>
      title.includes(ignored.toLowerCase())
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
    let author: string;
    if (
      isInlineComment(this.context.payload) ||
      isPullRequestComment(this.context.payload) ||
      isDiscussionComment(this.context.payload) ||
      isIssueComment(this.context.payload)
    ) {
      author = this.context.payload.comment.user.login.toLowerCase();
    } else if (isIssue(this.context.payload)) {
      author = this.context.payload.issue.user.login.toLowerCase();
    } else if (isDiscussion(this.context.payload)) {
      author = this.context.payload.discussion.user.login.toLowerCase();
    } else {
      throw new SystemError('Unhandled case');
    }

    const { always, never } = ChatConfig.getChatAllow(this.context, this.config);

    if (!!always.length && always.includes(author)) {
      return false;
    }

    return never.includes(author);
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
    if (isInlineComment(this.context.payload)) {
      return this.context.payload.pull_request.title;
    } else if (
      isPullRequestComment(this.context.payload) ||
      isIssueComment(this.context.payload) ||
      isIssue(this.context.payload)
    ) {
      return this.context.payload.issue.title;
    } else if (isDiscussion(this.context.payload) || isDiscussionComment(this.context.payload)) {
      return this.context.payload.discussion.title;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  private getLocked(): boolean {
    if (isInlineComment(this.context.payload)) {
      return this.context.payload.pull_request.locked;
    } else if (
      isIssueComment(this.context.payload) ||
      isIssue(this.context.payload) ||
      isPullRequestComment(this.context.payload)
    ) {
      return !!this.context.payload.issue.locked;
    } else if (isDiscussion(this.context.payload) || isDiscussionComment(this.context.payload)) {
      return this.context.payload.discussion.locked;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  private getClosed(): boolean {
    if (isInlineComment(this.context.payload)) {
      return this.context.payload.pull_request.state === 'closed';
    } else if (
      isIssueComment(this.context.payload) ||
      isIssue(this.context.payload) ||
      isPullRequestComment(this.context.payload)
    ) {
      return this.context.payload.issue.state === 'closed';
    } else if (isDiscussion(this.context.payload) || isDiscussionComment(this.context.payload)) {
      return this.context.payload.discussion.state !== 'open';
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  private getLabels(): Label[] {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return [];
    } else if (isInlineComment(this.context.payload)) {
      return this.context.payload.pull_request.labels;
    } else if (
      isPullRequestComment(this.context.payload) ||
      isIssue(this.context.payload) ||
      isIssueComment(this.context.payload)
    ) {
      return this.context.payload.issue.labels ?? [];
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  private async getBranchName(): Promise<string | null> {
    if (
      isDiscussionComment(this.context.payload) ||
      isDiscussion(this.context.payload) ||
      isIssue(this.context.payload)
    ) {
      return null;
    } else if (isInlineComment(this.context.payload)) {
      return this.context.payload.pull_request.head.ref;
    } else if (isPullRequestComment(this.context.payload) || isIssueComment(this.context.payload)) {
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
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  private getDraft(): boolean {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return false;
    } else if (isInlineComment(this.context.payload)) {
      return !!this.context.payload.pull_request.draft;
    } else if (
      isPullRequestComment(this.context.payload) ||
      isIssue(this.context.payload) ||
      isIssueComment(this.context.payload)
    ) {
      return !!this.context.payload.issue.draft;
    } else {
      throw new SystemError('Unhandled case');
    }
  }

  private async getMerged(): Promise<boolean> {
    if (isDiscussionComment(this.context.payload) || isDiscussion(this.context.payload)) {
      return false;
    } else if (isInlineComment(this.context.payload)) {
      return !!this.context.payload.pull_request.merged_at;
    } else if (
      isPullRequestComment(this.context.payload) ||
      isIssue(this.context.payload) ||
      isIssueComment(this.context.payload)
    ) {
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
    } else {
      throw new SystemError('Unhandled case');
    }
  }
}
