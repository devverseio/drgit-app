import { Context, Probot } from 'probot';
import { Config } from '~common/types';
import { BaseError } from '~errors';
import { UserErrorEvent, UserErrorListener } from '~events';
import { ChatHandler, ReviewHandler, SummaryHandler } from '~handlers';
import { isInvalidApiKeyError } from '~helpers';
import { AppService, ConfigService, MailService, OpenAiService, RateLimitedQueueService } from '~services';

export class AppHandler {
  private readonly appService: AppService;
  private readonly configService: ConfigService;
  private readonly openAiService: OpenAiService;
  private readonly queueService: RateLimitedQueueService;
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

    this.reviewHandler = new ReviewHandler(this.openAiService, this.queueService);
    this.summaryHandler = new SummaryHandler(this.openAiService, this.queueService);
    this.chatHandler = new ChatHandler(this.openAiService, this.appService, this.queueService);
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
        this.triggerErrorNotification(error as BaseError, config, context.payload.repository.html_url);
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
        this.triggerErrorNotification(error as BaseError, config, context.payload.repository.html_url);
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
  }
}
