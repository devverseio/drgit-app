import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class SendEmailError extends BaseError {
  constructor(message = 'Failed to send emails', severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message, 'system', severity, cause);
  }
}
