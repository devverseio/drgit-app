import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class DiffError extends BaseError {
  constructor(message = 'Error in diff operation', severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message, 'system', severity, cause);
  }
}
