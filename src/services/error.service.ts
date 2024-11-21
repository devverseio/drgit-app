import { Config } from '~common/types';
import { BaseError } from '~errors';
import { UserErrorEvent } from '~events';
import { isBaseError } from '~helpers';
import { systemLogger } from '~loggers';

export class ErrorService {
  private static triggerErrorNotification(error: BaseError, config: Config | undefined, repositoryUrl: string): void {
    const userErrorEvent = UserErrorEvent.getInstance();

    userErrorEvent.emitErrorEvent([
      {
        error
      },
      config,
      repositoryUrl

    ]);
  }

  static handleError(error: unknown, config: Config | undefined, repositoryUrl: string): void {
    if (isBaseError(error)) {
      if (error.type === 'user') {
        this.triggerErrorNotification(error, config, repositoryUrl);

        return;
      }
    }

    systemLogger.error(error);
  }

  static handleInfo(error: unknown, config: Config | undefined, repositoryUrl: string): void {
    if (isBaseError(error)) {
      if (error.type === 'user') {
        this.triggerErrorNotification(error, config, repositoryUrl);

        return;
      }
    }

    systemLogger.error(error);
  }
}
