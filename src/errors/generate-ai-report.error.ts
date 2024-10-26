import { InternalError } from './internal.error';

export class GenerateAiReportError extends InternalError {
  constructor(message = 'Error generating AI report') {
    super(message);
  }
}
