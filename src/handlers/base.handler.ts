import { EmitterWebhookEventName } from '@octokit/webhooks';
import { Context } from 'probot';
import { Config } from '~common/types';
import { UserErrorEvent } from '~events';
import { isBaseError } from '~helpers';
import { appLogger } from '~loggers';

export abstract class BaseHandler<EventName extends EmitterWebhookEventName> {
  abstract handle(context: Context<EventName>, apiKey: string, config: Config): Promise<void>;

  protected handleError(error: unknown, config: Config, repositoryUrl: string): void {
    const userErrorEvent = UserErrorEvent.getInstance();

    if (isBaseError(error)) {
      if (error.type === 'user') {
        userErrorEvent.emitErrorEvent([
          {
            error
          },
          config,
          repositoryUrl

        ]);

        return;
      }
    }

    appLogger.error(error);
  }
}
