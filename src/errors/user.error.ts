import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class UserError extends BaseError {
  constructor(message: string, severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message, 'user', severity, cause);
  }
}
