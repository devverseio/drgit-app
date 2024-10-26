import { InternalError } from './internal.error';

export class GenerateReportError extends InternalError {
  constructor(message = 'Error generating report') {
    super(message);
  }
}
