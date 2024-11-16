import { Config } from '~common/types';
import { EventErrorPayload, UserErrorEvent } from '~events';
import { isError } from '~helpers';
import { MailService, RateLimitedQueueService } from '~services';

export class UserErrorListener {
  private readonly event: UserErrorEvent;
  private readonly emailService: MailService;
  private readonly queue: RateLimitedQueueService;

  constructor() {
    this.emailService = MailService.getInstance();
    this.queue = RateLimitedQueueService.getInstance();
    this.event = new UserErrorEvent();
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
    Config,
    string
  ]): Promise<void> {
    const { error } = payload;

    if (
      config.debug.enabled &&
      config.debug.integrations.email.enabled &&
      config.debug.integrations.email.severities.includes(error.severity)
    ) {
      try {
        await Promise.all(
          config.debug.integrations.email.owners.map((owner) =>
            this.queue.schedule(() =>
              this.emailService.send(owner, 'Something went wrong', {
                template: 'error.view',
                context: {
                  errorMessage: error.message,
                  errorCause: isError(error.cause) ? error.cause.message : 'Unknown error',
                  errorStackTrace: error.stack,
                  repositoryUrl
                }
              })
            )
          )
        );
      } catch {
        // TODO Log internal error
      }
    }
  }
}
