import { Context } from 'probot';
import { Config } from '~common/types';

export class SummarySkipConditions {
  constructor(
    private readonly context: Context<'pull_request'>,
    private readonly config: Config
  ) {}

  shouldSkip(): boolean {
    const skipChecks: boolean[] = [
      this.isDisabled(),
      this.isLabelIgnored(),
      this.isTitleIgnored(),
      this.isBranchIgnored(),
      this.isClosed(),
      this.isDraft(),
      this.isLocked(),
      this.isMerged(),
      this.isUserIgnored()
    ];

    return skipChecks.some(Boolean);
  }

  private isDisabled(): boolean {
    return !this.config.summary.enabled;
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
    const user = this.context.payload.pull_request.user.login.toLowerCase();
    const { always, never } = this.config.summary.allow['pull-requests'];

    // Skip if user is excepted or not explicitly allowed
    return never.includes(user) || (!always.includes(user) && always.length > 0);
  }

  private getIgnoreConfig(key: keyof Config['summary']['ignore']['pull-requests']): string[] {
    return this.config.summary.ignore['pull-requests'][key];
  }

  private getStopOnConfig(key: keyof Config['summary']['stop-on']['pull-requests']): boolean {
    return this.config.summary['stop-on']['pull-requests'][key];
  }
}
