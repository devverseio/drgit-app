import { Context, Probot } from 'probot';
import { Config } from '~common/types';
import { UserErrorListener } from '~events';
import { ChatHandler, ReviewHandler, SummaryHandler } from '~handlers';
import {
  AppService,
  CacheService,
  ConfigService,
  ErrorService,
  MailService,
  OpenAiService,
  RateLimitedQueueService
} from '~services';
import { MemberHandler } from './member.handler';
import { PushHandler } from './push.handler';

type Event = 'member' | 'pull_request_review_comment' | 'issue_comment' | 'discussion_comment' | 'pull_request';

export class AppHandler {
  private readonly appService: AppService;
  private readonly configService: ConfigService;
  private readonly openAiService: OpenAiService;
  private readonly queueService: RateLimitedQueueService;
  private readonly cacheService: CacheService;

  private readonly reviewHandler: ReviewHandler;
  private readonly summaryHandler: SummaryHandler;
  private readonly chatHandler: ChatHandler;
  private readonly memberHandler: MemberHandler;
  private readonly pushHandler: PushHandler;

  constructor() {
    this.appService = AppService.getInstance();
    this.configService = ConfigService.getInstance();
    this.openAiService = OpenAiService.getInstance();
    this.queueService = RateLimitedQueueService.getInstance();
    this.cacheService = CacheService.getInstance();

    this.reviewHandler = new ReviewHandler(this.openAiService, this.queueService, this.cacheService);
    this.summaryHandler = new SummaryHandler(this.openAiService, this.queueService, this.cacheService);
    this.chatHandler = new ChatHandler(this.openAiService, this.appService, this.queueService, this.cacheService);
    this.memberHandler = new MemberHandler(this.cacheService);
    this.pushHandler = new PushHandler(this.cacheService, this.configService);
  }

  async init(): Promise<void> {
    try {
      await MailService.getInstance();

      new UserErrorListener().listen();
    } catch (error) {
      ErrorService.handleError(error, undefined, '');
    }
  }

  private async prepareEvents(
    context: Context<Event>,
    callback: (apiKey: string, config: Config) => Promise<void>
  ): Promise<void> {
    let config: Config | undefined;
    let apiKey: string | undefined;

    try {
      apiKey = await this.configService.getApiKey(context);
      config = await this.configService.getConfig(context, apiKey);

      await callback(apiKey, config);
    } catch (error) {
      ErrorService.handleError(error, config, context.payload.repository.html_url);
    }
  }

  private async handlePullRequestEvents(context: Context<'pull_request'>): Promise<void> {
    await this.prepareEvents(context, async (apiKey, config) => {
      await this.appService.init(context);
      await this.summaryHandler.handle(context, apiKey, config);
      await this.reviewHandler.handle(context, apiKey, config);
    });
  }

  private async handleCommentEvents(
    context: Context<'pull_request_review_comment' | 'issue_comment' | 'discussion_comment'>
  ): Promise<void> {
    await this.prepareEvents(context, async (apiKey, config) => {
      await this.appService.init(context);
      await this.chatHandler.handle(context, apiKey, config);
    });
  }

  private async handleMemberEvents(context: Context<'member.added' | 'member.removed'>): Promise<void> {
    await this.prepareEvents(context, (apiKey) => this.memberHandler.handle(context, apiKey));
  }

  private async handlePushEvent(context: Context<'push'>): Promise<void> {
    await this.prepareEvents(context, (apiKey) => this.pushHandler.handle(context, apiKey));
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

    app.on('push', this.handlePushEvent.bind(this));
  }
}
