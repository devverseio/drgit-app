import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class GenerateReportError extends BaseError {
  constructor(message = 'Error generating report', severity: Severity = Severity.ERROR, cause?: Error) {
    super(message, 'system', severity, cause);
  }
}
