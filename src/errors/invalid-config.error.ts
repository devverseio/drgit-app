import { InternalError } from './internal.error';

export class InvalidConfigError extends InternalError {
  constructor(message = 'Invalid configuration error') {
    super(message);
  }
}
