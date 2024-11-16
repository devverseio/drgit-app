import { Context, Probot } from 'probot';
import { Config } from '~common/types';
import { BaseError, InvalidApiKeyError } from '~errors';
import { UserErrorEvent } from '~events';
import { listenUserError } from '~events/listeners';
import { ChatHandler, ReviewHandler, SummaryHandler } from '~handlers';
import { isInvalidApiKeyError } from '~helpers';
import { AppService, ConfigService, OpenAiService, RateLimitedQueueService } from '~services';

export default (app: Probot): void => {
  const configService = ConfigService.getInstance();
  const openAiService = OpenAiService.getInstance();
  const appService = AppService.getInstance();
  const queueService = RateLimitedQueueService.getInstance();
  const userErrorEvent = new UserErrorEvent();

  const reviewHandler = new ReviewHandler(openAiService, queueService);
  const summaryHandler = new SummaryHandler(openAiService, queueService);
  const chatHandler = new ChatHandler(openAiService, appService, queueService);

  listenUserError(userErrorEvent);

  const notifyUserForError = (error: BaseError, config: Config, repositoryUrl: string): void => {
    userErrorEvent.emitErrorEvent([
      {
        error
      },
      config,
      repositoryUrl

    ]);
  };

  const handlePullRequestEvents = async (context: Context<'pull_request'>): Promise<void> => {
    const [apiKey, config] = await Promise.all([configService.getApiKey(context), configService.getConfig(context)]);

    try {
      if (!apiKey) {
        throw new InvalidApiKeyError();
      }

      await appService.init(context);
      await summaryHandler.handle(context, apiKey, config);
      await reviewHandler.handle(context, apiKey, config);
    } catch (error: unknown) {
      if (isInvalidApiKeyError(error)) {
        notifyUserForError(error, config, context.payload.repository.html_url);
      }
    }
  };

  const handleCommentEvents = async (
    context: Context<'pull_request_review_comment' | 'issue_comment' | 'discussion_comment'>
  ): Promise<void> => {
    const [apiKey, config] = await Promise.all([configService.getApiKey(context), configService.getConfig(context)]);

    try {
      if (!apiKey) {
        throw new InvalidApiKeyError();
      }

      await appService.init(context);
      await chatHandler.handle(context, apiKey, config);
    } catch (error: unknown) {
      if (isInvalidApiKeyError(error)) {
        notifyUserForError(error, config, context.payload.repository.html_url);
      }
    }
  };

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened' // FIX This should be removed for production

    ],
    handlePullRequestEvents
  );

  app.on(
    [
      'pull_request_review_comment.created', // Inline comments that occurs in PRs only
      'issue_comment.created',
      'discussion_comment.created'

    ],
    handleCommentEvents
  );
};
