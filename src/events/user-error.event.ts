import { EventEmitter } from 'events';
import { Config, EventPayload } from '~common/types';

export class UserErrorEvent extends EventEmitter<Record<'user.error', [EventPayload, Config]>> {
  constructor() {
    super();
  }

  emitErrorEvent([
    payload,
    config
  ]: [
    EventPayload,
    Config
  ]): void {
    this.emit('user.error', payload, config);
  }

  onErrorEvent(listener: (payload: [EventPayload, Config]) => void): void {
    this.on('user.error', (payload, config) => listener([payload, config]));
  }
}
