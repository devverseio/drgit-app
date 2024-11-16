import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class GetFileContentError extends BaseError {
  constructor(message = 'Error getting file content', severity: Severity = Severity.ERROR, cause?: Error) {
    super(message, 'system', severity, cause);
  }
}
