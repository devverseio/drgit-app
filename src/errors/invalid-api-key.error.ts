import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class InvalidApiKeyError extends BaseError {
  constructor(message = 'Invalid Dr. GitHub API key', severity: Severity = Severity.ERROR, cause?: Error) {
    super(message, 'user', severity, cause);
  }
}
