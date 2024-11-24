import { Config } from '~common/types';
import { TypedEventEmitter } from '~utils';
import { EventErrorPayload } from './payloads';

type EventMap = {
  'user.error': [EventErrorPayload, Config | undefined, string];
};

export class UserErrorEvent {
  private static instance: UserErrorEvent;
  private readonly eventEmitter = new TypedEventEmitter<EventMap>();

  private constructor() {}

  static getInstance(): UserErrorEvent {
    if (!UserErrorEvent.instance) {
      UserErrorEvent.instance = new UserErrorEvent();
    }

    return UserErrorEvent.instance;
  }

  emitErrorEvent(data: EventMap['user.error']): boolean {
    return this.eventEmitter.emit('user.error', ...data);
  }

  onErrorEvent(listener: (...data: EventMap['user.error']) => void): void {
    this.eventEmitter.on('user.error', listener);
  }

  offErrorEvent(listener: (...data: EventMap['user.error']) => void): void {
    this.eventEmitter.off('user.error', listener);
  }
}
