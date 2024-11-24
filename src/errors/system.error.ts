import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class SystemError extends BaseError {
  constructor(message: string, severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message, 'system', severity, cause);
  }
}
