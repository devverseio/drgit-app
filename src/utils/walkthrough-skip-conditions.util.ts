import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context } from 'probot';
import { Config } from '~common/types';
import { getUserContributorsCacheKey } from '~helpers';
import { CacheService } from '~services';

export class WalkthroughSkipConditions {
  constructor(
    private readonly context: Context<'pull_request'>,
    private readonly config: Config,
    private readonly cacheService: CacheService,
    private readonly apiKey: string
  ) {}

  async shouldSkip(): Promise<boolean> {
    const skipChecks = [
      this.isDisabled(),
      this.isLabelIgnored(),
      this.isTitleIgnored(),
      this.isBranchIgnored(),
      this.isClosed(),
      this.isDraft(),
      this.isLocked(),
      this.isMerged(),
      this.isUserIgnored(),
      this.isContributorOnly(),
      this.isAuthorOnly()
    ];

    return (await Promise.all(skipChecks)).some(Boolean);
  }

  private async isContributorOnly(): Promise<boolean> {
    const { 'contributors-only': contributorsOnly, always } = this.config.walkthrough.allow['pull-requests'];

    if (contributorsOnly) {
      const contributors = await this.cacheService.get<
        RestEndpointMethodTypes['repos']['listContributors']['response']['data']
      >(getUserContributorsCacheKey(this.apiKey));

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
    const { 'authors-only': authorsOnly, always } = this.config.walkthrough.allow['pull-requests'];

    if (authorsOnly) {
      const author = this.context.payload.pull_request.user.login;
      const sender = this.context.payload.sender.login;

      return (
        sender.toLowerCase() !== author.toLowerCase() &&
        !always.some((allowedUser) => allowedUser.toLowerCase() === sender.toLowerCase())
      ); // user isn't the author, but is always allowed
    }

    return false;
  }

  private isDisabled(): boolean {
    return !this.config.walkthrough.enabled;
  }

  private isClosed(): boolean {
    const { state } = this.context.payload.pull_request;

    return this.getStopOnConfig('closed') && state === 'closed';
  }

  private isDraft(): boolean {
    const { draft } = this.context.payload.pull_request;

    return this.getStopOnConfig('draft') && draft;
  }

  private isLocked(): boolean {
    const { locked } = this.context.payload.pull_request;

    return this.getStopOnConfig('locked') && locked;
  }

  private isMerged(): boolean {
    const { merged } = this.context.payload.pull_request;

    return this.getStopOnConfig('merged') && !!merged;
  }

  private isLabelIgnored(): boolean {
    const { labels } = this.context.payload.pull_request;

    return this.getIgnoreConfig('labels').some((ignored) =>
      labels.some((label) => label.name.toLowerCase().includes(ignored.toLowerCase()))
    );
  }

  private isTitleIgnored(): boolean {
    const { title } = this.context.payload.pull_request;

    return this.getIgnoreConfig('titles').some((ignored) => title.toLowerCase().includes(ignored.toLowerCase()));
  }

  private isBranchIgnored(): boolean {
    const { ref } = this.context.payload.pull_request.head;

    return this.getIgnoreConfig('branches').some((ignored) => ref.toLowerCase().includes(ignored.toLowerCase()));
  }

  private isUserIgnored(): boolean {
    const user = this.context.payload.sender.login.toLowerCase();
    const { always, never } = this.config.walkthrough.allow['pull-requests'];

    if (!!always.length && always.includes(user)) {
      return false;
    }

    return never.includes(user);
  }

  private getIgnoreConfig(key: keyof Config['walkthrough']['ignore']['pull-requests']): string[] {
    return this.config.walkthrough.ignore['pull-requests'][key];
  }

  private getStopOnConfig(key: keyof Config['walkthrough']['stop-on']['pull-requests']): boolean {
    return this.config.walkthrough['stop-on']['pull-requests'][key];
  }
}
