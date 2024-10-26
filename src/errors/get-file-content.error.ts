import { InternalError } from './internal.error';

export class GetFileContentError extends InternalError {
  constructor(message = 'Error getting file content') {
    super(message);
  }
}
