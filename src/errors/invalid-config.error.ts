import { BaseError } from './base.error';

export class InvalidConfigError extends BaseError {
  constructor(message = 'Invalid configuration error', cause?: Error) {
    super(message, 'user', cause);
  }
}
