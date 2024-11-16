import { Severity } from '~common/enums';
import { Config, EventPayload } from '~common/types';
import { UserErrorEvent } from '~events';
import { MailService, RateLimitedQueueService } from '~services';

export const listenUserError = (userErrorEvent: UserErrorEvent): void => {
  const emailService = MailService.getInstance();
  const queue = RateLimitedQueueService.getInstance();

  userErrorEvent.onErrorEvent(
    async ([
      payload,
      config
    ]: [
      EventPayload,
      Config
    ]) => {
      const { subject, text } = payload;

      // TODO Create a class for handling email notifications
      try {
        if (
          config.debug.enabled &&
          config.debug.integrations.email.enabled &&
          config.debug.integrations.email.severities.includes(Severity.ERROR)
        ) {
          config.debug.integrations.email.owners.map((owner) =>
            queue.schedule(() =>
              emailService.send(owner, subject, {
                template: 'error.view',
                context: {
                  content: text
                }
              })
            )
          );
        }
      } catch {
        // TODO Catch error
      }
    }
  );
};
