import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class DiffError extends BaseError {
  constructor(message = 'Error in diff operation', severity: Severity = Severity.ERROR, cause?: Error) {
    super(message, 'system', severity, cause);
  }
}
