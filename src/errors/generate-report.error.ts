import { BaseError } from './base.error';

export class GenerateReportError extends BaseError {
  constructor(message = 'Error generating report', cause?: Error) {
    super(message, 'system', cause);
  }
}
