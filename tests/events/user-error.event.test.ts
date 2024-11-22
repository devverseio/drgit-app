import { describe, expect, it, vi } from 'vitest';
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
      error: new Error('Something went wrong')
    };
    const listener = vi.fn();

    userErrorEvent.onErrorEvent(listener);

    const result = userErrorEvent.emitErrorEvent([payload, undefined, 'repository url']);

    expect(result).toBe(true);
    expect(listener).toHaveBeenCalledWith(payload, undefined, 'repository url');
  });

  it('should not call listener after offErrorEvent is invoked', () => {
    const userErrorEvent = UserErrorEvent.getInstance();
    const listener = vi.fn();

    userErrorEvent.onErrorEvent(listener);
    userErrorEvent.offErrorEvent(listener);
    userErrorEvent.emitErrorEvent([{ error: new Error('Something went wrong') }, undefined, 'error message']);

    expect(listener).not.toHaveBeenCalled();
  });
});
