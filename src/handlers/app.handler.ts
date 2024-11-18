import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context, Probot } from 'probot';
import { Config } from '~common/types';
import { BaseError, InternalError } from '~errors';
import { UserErrorEvent, UserErrorListener } from '~events';
import { ChatHandler, ReviewHandler, SummaryHandler } from '~handlers';
import { isInvalidApiKeyError } from '~helpers';
import { appLogger } from '~loggers';
import {
  AppService,
  CacheService,
  ConfigService,
  GitHubService,
  MailService,
  OpenAiService,
  RateLimitedQueueService
} from '~services';

export class AppHandler {
  private readonly appService: AppService;
  private readonly configService: ConfigService;
  private readonly openAiService: OpenAiService;
  private readonly queueService: RateLimitedQueueService;
  private readonly cacheService: CacheService;
  private readonly userErrorEvent: UserErrorEvent;

  private readonly reviewHandler: ReviewHandler;
  private readonly summaryHandler: SummaryHandler;
  private readonly chatHandler: ChatHandler;

  constructor() {
    this.appService = AppService.getInstance();
    this.configService = ConfigService.getInstance();
    this.openAiService = OpenAiService.getInstance();
    this.queueService = RateLimitedQueueService.getInstance();
    this.userErrorEvent = UserErrorEvent.getInstance();
    this.cacheService = CacheService.getInstance();

    this.reviewHandler = new ReviewHandler(this.openAiService, this.queueService, this.cacheService);
    this.summaryHandler = new SummaryHandler(this.openAiService, this.queueService, this.cacheService);
    this.chatHandler = new ChatHandler(this.openAiService, this.appService, this.queueService, this.cacheService);
  }

  async init(): Promise<void> {
    await MailService.getInstance();

    new UserErrorListener().listen();
  }

  private triggerErrorNotification(error: BaseError, config: Config | undefined, repositoryUrl: string): void {
    this.userErrorEvent.emitErrorEvent([
      {
        error
      },
      config,
      repositoryUrl

    ]);
  }

  private async handlePullRequestEvents(context: Context<'pull_request'>): Promise<void> {
    let config: Config | undefined;
    let apiKey: string | undefined;

    try {
      [apiKey, config] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      await this.appService.init(context);
      await this.summaryHandler.handle(context, apiKey, config);
      await this.reviewHandler.handle(context, apiKey, config);
    } catch (error: unknown) {
      if (isInvalidApiKeyError(error)) {
        this.triggerErrorNotification(error, config, context.payload.repository.html_url);
      }
    }
  }

  private async handleCommentEvents(
    context: Context<'pull_request_review_comment' | 'issue_comment' | 'discussion_comment'>
  ): Promise<void> {
    let config: Config | undefined;
    let apiKey: string | undefined;

    try {
      [apiKey, config] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      await this.appService.init(context);
      await this.chatHandler.handle(context, apiKey, config);
    } catch (error: unknown) {
      if (isInvalidApiKeyError(error)) {
        this.triggerErrorNotification(error, config, context.payload.repository.html_url);
      }
    }
  }

  private async handleMemberEvents(context: Context<'member.added' | 'member.removed'>): Promise<void> {
    let config: Config | undefined;
    let apiKey: string | undefined;

    try {
      [apiKey, config] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      const { action, member } = context.payload;
      const contributorsCacheKey = `${apiKey}:contributors`;
      // TODO TTL should be variable based on the repo activity
      const contributorsCacheTtl = 60 * 60 * 24; // Cache for 24 hours

      const cachedContributors =
        await this.cacheService.get<RestEndpointMethodTypes['repos']['listContributors']['response']['data']>(
          contributorsCacheKey
        );

      if (!cachedContributors) {
        const contributors = await GitHubService.getContributors(context);

        if (contributors.length >= 500) {
          throw new InternalError(`Unhandled too many contributors in ${context.payload.repository.name}`);
        }

        await this.cacheService.set(contributorsCacheKey, contributors, contributorsCacheTtl);

        return;
      }

      if (action === 'removed') {
        const filteredCacheContributors = cachedContributors.filter(
          (contributor) => contributor.login !== member.login
        );

        await this.cacheService.set(contributorsCacheKey, filteredCacheContributors, contributorsCacheTtl);
      } else {
        await this.cacheService.set(contributorsCacheKey, [...cachedContributors, member], contributorsCacheTtl);
      }
    } catch (error: unknown) {
      if (isInvalidApiKeyError(error)) {
        this.triggerErrorNotification(error, config, context.payload.repository.html_url);
      } else {
        appLogger.error(error);
      }
    }
  }

  registerEventHandlers(app: Probot): void {
    app.on(
      [
        'pull_request.opened',
        'pull_request.synchronize',
        'pull_request.reopened' // FIX This should be removed for production

      ],
      this.handlePullRequestEvents.bind(this)
    );

    app.on(
      [
        'pull_request_review_comment.created', // Inline comments in PRs only
        'issue_comment.created',
        'discussion_comment.created'

      ],
      this.handleCommentEvents.bind(this)
    );

    app.on(
      [
        'member.added',
        'member.removed'
      ],
      this.handleMemberEvents.bind(this)
    );
  }
}
