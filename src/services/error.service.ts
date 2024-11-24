import { Severity } from '~common/enums';
import { Config } from '~common/types';
import { BaseError, SystemError } from '~errors';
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

  static handleError(error: unknown, config: Config | undefined, repositoryUrl: string | undefined): void {
    if (isBaseError(error)) {
      if (error.type === 'user') {
        if (!repositoryUrl) {
          this.handleError(
            new SystemError('Provide repository URL for user-based errors', Severity.ERROR, error),
            undefined,
            undefined
          );
          return;
        }
        this.triggerErrorNotification(error, config, repositoryUrl);

        return;
      }
    }

    systemLogger.error(error);
  }
}
