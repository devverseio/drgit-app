import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class InvalidApiKeyError extends BaseError {
  constructor(message = 'Invalid Dr. Git API key', severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message, 'user', severity, cause);
  }
}
