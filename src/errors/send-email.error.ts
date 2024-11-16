import { InternalError } from './internal.error';

export class SendEmailError extends InternalError {
  constructor(message = 'Failed to send emails') {
    super(message);
  }
}
