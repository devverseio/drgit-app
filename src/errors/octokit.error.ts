import { BaseError } from './base.error';

export class OctokitError extends BaseError {
  constructor(message = 'Failed to call Octokit', cause?: Error) {
    super(message, 'system', cause);
  }
}
