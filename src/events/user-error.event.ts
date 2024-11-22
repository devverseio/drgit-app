import { EventEmitter } from 'events';
import { Config } from '~common/types';
import { EventErrorPayload } from './payloads';

export class UserErrorEvent extends EventEmitter<
  Record<'user.error', [EventErrorPayload, Config | undefined, string]>
> {
  private static instance: UserErrorEvent;

  private constructor() {
    super();
  }

  static getInstance(): UserErrorEvent {
    if (!UserErrorEvent.instance) {
      UserErrorEvent.instance = new UserErrorEvent();
    }

    return UserErrorEvent.instance;
  }

  emitErrorEvent(data: [EventErrorPayload, Config | undefined, string]): void {
    this.emit('user.error', ...data);
  }

  onErrorEvent(listener: (data: [EventErrorPayload, Config | undefined, string]) => void): void {
    this.on('user.error', (...data) => listener(data));
  }
}
