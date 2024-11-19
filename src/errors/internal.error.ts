import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class InternalError extends BaseError {
  constructor(message = 'Internal error occurred', severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message, 'system', severity, cause);
  }
}
