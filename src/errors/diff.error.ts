import { InternalError } from './internal.error';

export class DiffError extends InternalError {
  constructor(message = 'Error in diff operation') {
    super(message);
  }
}
