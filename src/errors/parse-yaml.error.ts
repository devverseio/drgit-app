import { BaseError } from './base.error';

export class ParseYamlError extends BaseError {
  constructor(message = 'Unable to parse YAML file', cause?: Error) {
    super(message, 'user', cause);
  }
}
