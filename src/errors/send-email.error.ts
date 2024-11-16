import { BaseError } from './base.error';

export class SendEmailError extends BaseError {
  constructor(message = 'Failed to send emails', cause?: Error) {
    super(message, 'system', cause);
  }
}
