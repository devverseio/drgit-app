import { describe, expect, it, vi } from 'vitest';
import { UserError } from '../../src/errors';
import { UserErrorEvent } from '../../src/events';
import { EventErrorPayload } from '../../src/events/payloads';

describe('UserErrorEvent', () => {
  it('should return the same instance when getInstance is called multiple times', () => {
    const instance1 = UserErrorEvent.getInstance();
    const instance2 = UserErrorEvent.getInstance();

    expect(instance1).toBe(instance2);
  });

  it('should emit "user.error" event with undefined Config', () => {
    const userErrorEvent = UserErrorEvent.getInstance();
    const payload: EventErrorPayload = {
      error: new UserError('Something went wrong')
    };
    const listener = vi.fn();

    userErrorEvent.onErrorEvent(listener);

    const result = userErrorEvent.emitErrorEvent([payload, undefined, 'repository url']);

    expect(result).toBe(true);
    expect(listener).toHaveBeenCalledWith(payload, undefined, 'repository url');
  });
});
