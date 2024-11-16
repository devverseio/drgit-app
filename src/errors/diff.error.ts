import { BaseError } from './base.error';

export class DiffError extends BaseError {
  constructor(message = 'Error in diff operation', cause?: Error) {
    super(message, 'system', cause);
  }
}
