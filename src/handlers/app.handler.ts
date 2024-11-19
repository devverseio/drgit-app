import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context, Probot } from 'probot';
import { CacheKey, Config } from '~common/types';
import { appConfig, cacheConfig } from '~configs';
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
      apiKey = await this.configService.getApiKey(context);
      config = await this.configService.getConfig(context, apiKey);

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
      apiKey = await this.configService.getApiKey(context);
      config = await this.configService.getConfig(context, apiKey);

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
      apiKey = await this.configService.getApiKey(context);
      config = await this.configService.getConfig(context, apiKey);

      const { action, member } = context.payload;
      const contributorsCacheKey: CacheKey = `github/${apiKey}:contributors`;

      const cachedContributors =
        await this.cacheService.get<RestEndpointMethodTypes['repos']['listContributors']['response']['data']>(
          contributorsCacheKey
        );

      if (!cachedContributors) {
        const contributors = await GitHubService.getContributors(context);

        if (contributors.length >= 500) {
          throw new InternalError(`Unhandled too many contributors in ${context.payload.repository.name}`);
        }

        await this.cacheService.set(contributorsCacheKey, contributors, cacheConfig.ttl);

        return;
      }

      if (action === 'removed') {
        const filteredCacheContributors = cachedContributors.filter(
          (contributor) => contributor.login !== member.login
        );

        await this.cacheService.set(contributorsCacheKey, filteredCacheContributors, cacheConfig.ttl);
      } else {
        await this.cacheService.set(contributorsCacheKey, [...cachedContributors, member], cacheConfig.ttl);
      }
    } catch (error: unknown) {
      if (isInvalidApiKeyError(error)) {
        this.triggerErrorNotification(error, config, context.payload.repository.html_url);
      } else {
        appLogger.error(error);
      }
    }
  }

  private async handlePushEvent(context: Context<'push'>): Promise<void> {
    const modifiedFiles = context.payload.commits.flatMap((commit) => commit.modified);

    if (!modifiedFiles.some((modifiedFile) => appConfig.configFileNames.includes(modifiedFile))) {
      return;
    }

    let config: Config | undefined;
    let apiKey: string | undefined;

    try {
      apiKey = await this.configService.getApiKey(context);

      await this.cacheService.delete(`github/${apiKey}:config`);

      config = await this.configService.getConfig(context, apiKey);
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

    app.on('push', async (context) => this.handlePushEvent(context));
  }
}
