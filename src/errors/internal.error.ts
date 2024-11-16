import { BaseError } from './base.error';

export class InternalError extends BaseError {
  constructor(message = 'Internal error occurred', cause?: Error) {
    super(message, 'system', cause);
  }
}
