import { EventEmitter } from 'events';
import { Config } from '~common/types';
import { EventErrorPayload } from './payloads';

export class UserErrorEvent extends EventEmitter<Record<'user.error', [EventErrorPayload, Config, string]>> {
  constructor() {
    super();
  }

  emitErrorEvent(data: [EventErrorPayload, Config, string]): void {
    this.emit('user.error', ...data);
  }

  onErrorEvent(listener: (data: [EventErrorPayload, Config, string]) => void): void {
    this.on('user.error', (...data) => listener(data));
  }
}
