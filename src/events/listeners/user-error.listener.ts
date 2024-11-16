import { Config } from '~common/types';
import { EventErrorPayload, UserErrorEvent } from '~events';
import { isError } from '~helpers';
import { appLogger } from '~loggers';
import { MailService, RateLimitedQueueService } from '~services';

export class UserErrorListener {
  private readonly event: UserErrorEvent;
  private readonly queue: RateLimitedQueueService;

  constructor() {
    this.queue = RateLimitedQueueService.getInstance();
    this.event = UserErrorEvent.getInstance();
  }

  listen(): void {
    this.event.onErrorEvent(this.handleUserErrorEvent.bind(this));
  }

  private async handleUserErrorEvent([
    payload,
    config,
    repositoryUrl
  ]: [
    EventErrorPayload,
    (
      | Config
      | undefined
    ),
    string

  ]): Promise<void> {
    const mailService = await MailService.getInstance();
    const { error } = payload;

    if (
      config &&
      config.debug.enabled &&
      config.debug.integrations.email.enabled &&
      config.debug.integrations.email.severities.includes(error.severity)
    ) {
      try {
        const emailTasks = config.debug.integrations.email.owners.map((owner) =>
          this.queue.schedule(() =>
            mailService.send(owner, 'Something went wrong', {
              template: 'error.view',
              context: {
                errorMessage: error.message,
                errorCause: isError(error.cause) ? error.cause.message : 'Unknown error',
                errorStackTrace: error.stack,
                repositoryUrl
              }
            })
          )
        );

        await Promise.all(emailTasks);
      } catch (error: unknown) {
        appLogger.error(error);
      }
    }
  }
}
