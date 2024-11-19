import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class InvalidConfigError extends BaseError {
  constructor(message = 'Invalid configuration error', severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message, 'user', severity, cause);
  }
}
