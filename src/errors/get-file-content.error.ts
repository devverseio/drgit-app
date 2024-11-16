import { BaseError } from './base.error';

export class GetFileContentError extends BaseError {
  constructor(message = 'Error getting file content', cause?: Error) {
    super(message, 'system', cause);
  }
}
