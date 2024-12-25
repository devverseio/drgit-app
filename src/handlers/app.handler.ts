import { Context, Probot } from 'probot';
import { envs } from '~common/consts';
import { Config } from '~common/types';
import { UserErrorListener } from '~events';
import {
  ChatCommandHandler,
  ChatHandler,
  DiagramHandler,
  ReviewHandler,
  SummaryHandler,
  WalkthroughHandler
} from '~handlers';
import { systemLogger } from '~loggers';
import { AiService, AppService, CacheService, ConfigService, ErrorService, QueueService } from '~services';
import { ContributorHandler } from './contributor.handler';
import { installationHandler } from './installation.handler';
import { PushHandler } from './push.handler';

type Event =
  | 'member'
  | 'pull_request_review_comment'
  | 'issue_comment'
  | 'discussion_comment'
  | 'discussion'
  | 'pull_request'
  | 'issues'
  | 'installation';
type PrepareEventHandlerCallback = (apiKey: string, config: Config) => Promise<void>;

export class AppHandler {
  private readonly services: {
    appService: AppService;
    configService: ConfigService;
    aiService: AiService;
    queueService: QueueService;
    cacheService: CacheService;
  };
  private readonly handlers: {
    reviewHandler: ReviewHandler;
    walkthroughHandler: WalkthroughHandler;
    summaryHandler: SummaryHandler;
    chatHandler: ChatHandler;
    contributorHandler: ContributorHandler;
    pushHandler: PushHandler;
    diagramHandler: DiagramHandler;
    installationHandler: installationHandler;
    chatCommandHandler: ChatCommandHandler;
  };

  constructor() {
    // Service initialization
    this.services = {
      appService: AppService.getInstance(),
      aiService: AiService.getInstance(),
      queueService: QueueService.getInstance(),
      cacheService: CacheService.getInstance(),
      configService: new ConfigService(CacheService.getInstance(), QueueService.getInstance())
    };

    // Handler initialization
    this.handlers = {
      reviewHandler: new ReviewHandler(
        this.services.aiService,
        this.services.queueService,
        this.services.cacheService,
        this.services.appService
      ),
      walkthroughHandler: new WalkthroughHandler(
        this.services.aiService,
        this.services.queueService,
        this.services.cacheService
      ),
      summaryHandler: new SummaryHandler(
        this.services.aiService,
        this.services.queueService,
        this.services.cacheService
      ),
      diagramHandler: new DiagramHandler(
        this.services.aiService,
        this.services.cacheService,
        this.services.queueService
      ),
      chatHandler: new ChatHandler(
        this.services.aiService,
        this.services.appService,
        this.services.queueService,
        this.services.cacheService
      ),
      chatCommandHandler: new ChatCommandHandler(
        this.services.appService,
        this.services.queueService,
        this.services.cacheService
      ),
      contributorHandler: new ContributorHandler(this.services.cacheService, this.services.queueService),
      pushHandler: new PushHandler(this.services.cacheService, this.services.configService),
      installationHandler: new installationHandler(this.services.cacheService)
    };
  }

  async init(): Promise<void> {
    new UserErrorListener().listen();

    if (envs.isDevelopment) {
      await this.services.cacheService.flush();

      systemLogger.info('Cache has been flushed');
    }
  }

  private async safeEventHandler(context: Context<Event>, callback: PrepareEventHandlerCallback): Promise<void> {
    let config: Config | undefined;
    let apiKey: string | undefined;

    try {
      apiKey = await this.services.configService.getApiKey(context);
      config = await this.services.configService.getConfig(context, apiKey);

      await this.services.appService.init(context);
      await callback(apiKey, config);
    } catch (error) {
      if ('repository' in context.payload) {
        const repositoryUrl = context.payload.repository.html_url;

        ErrorService.handleError(error, config, repositoryUrl);
      } else {
        ErrorService.handleError(error, undefined, undefined);
      }
    }
  }

  private async handlePullRequestEvents(context: Context<'pull_request'>): Promise<void> {
    await this.safeEventHandler(context, async (apiKey, config) => {
      await this.handlers.contributorHandler.safeCacheContributors(context, apiKey);
      await this.handlers.summaryHandler.handle(context, apiKey, config);
      await this.handlers.walkthroughHandler.handle(context, apiKey, config);
      await this.handlers.diagramHandler.handle(context, apiKey, config);
      await this.handlers.reviewHandler.handle(context, apiKey, config);
    });
  }

  private async handleCommentEvents(
    context: Context<'pull_request_review_comment' | 'issue_comment' | 'discussion_comment' | 'discussion' | 'issues'>
  ): Promise<void> {
    await this.safeEventHandler(context, async (apiKey, config) => {
      await this.handlers.contributorHandler.safeCacheContributors(context, apiKey);
      await this.handlers.chatHandler.handle(context, apiKey, config);
    });
  }

  private async handleCommandEvents(context: Context<'pull_request_review_comment' | 'pull_request'>): Promise<void> {
    await this.safeEventHandler(context, async (apiKey, config) => {
      await this.handlers.contributorHandler.safeCacheContributors(context, apiKey);
      const chatX = await this.handlers.chatCommandHandler.handle(context, apiKey, config);

      if (chatX.reviewTriggered) {
        await this.handlers.reviewHandler.handle(context, apiKey, config);
      }
    });
  }

  private async handleMemberEvents(context: Context<'member'>): Promise<void> {
    await this.safeEventHandler(context, (apiKey) => this.handlers.contributorHandler.handle(context, apiKey));
  }

  private async handlePushEvent(context: Context<'push'>): Promise<void> {
    await this.safeEventHandler(context, (apiKey) => this.handlers.pushHandler.handle(context, apiKey));
  }

  private async handleInstallationEvent(context: Context<'installation'>): Promise<void> {
    await this.safeEventHandler(context, (apiKey) => this.handlers.installationHandler.handle(context, apiKey));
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
        'discussion_comment.created',
        'discussion.created',
        'issues.opened'
      ],
      this.handleCommentEvents.bind(this)
    );

    app.on(
      [
        'pull_request_review_comment.created',
        'pull_request'
      ],
      this.handleCommandEvents.bind(this)
    );

    app.on(
      [
        'member.added',
        'member.removed'
      ],
      this.handleMemberEvents.bind(this)
    );

    app.on('push', this.handlePushEvent.bind(this));

    app.on('installation.deleted', this.handleInstallationEvent.bind(this));
  }
}
