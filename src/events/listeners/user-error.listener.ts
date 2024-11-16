import { Severity } from '~common/enums';
import { Config } from '~common/types';
import { EventErrorPayload, UserErrorEvent } from '~events';
import { isError } from '~helpers';
import { MailService, RateLimitedQueueService } from '~services';

export const listenUserError = (userErrorEvent: UserErrorEvent): void => {
  const emailService = MailService.getInstance();
  const queue = RateLimitedQueueService.getInstance();

  userErrorEvent.onErrorEvent(
    async ([
      payload,
      config,
      repositoryUrl
    ]: [
      EventErrorPayload,
      Config,
      string
    ]) => {
      const { error } = payload;

      // TODO Create a class for handling email notifications
      try {
        if (
          config.debug.enabled &&
          config.debug.integrations.email.enabled &&
          config.debug.integrations.email.severities.includes(Severity.ERROR)
        ) {
          config.debug.integrations.email.owners.map((owner) =>
            queue.schedule(() =>
              emailService.send(owner, 'Something went wrong', {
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
        }
      } catch {
        // TODO Log internal error
      }
    }
  );
};
