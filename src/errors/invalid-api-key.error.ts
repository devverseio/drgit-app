import { BaseError } from './base.error';

export class InvalidApiKeyError extends BaseError {
  constructor(message = 'Invalid Dr. GitHub API key', cause?: Error) {
    super(message, 'user', cause);
  }
}
