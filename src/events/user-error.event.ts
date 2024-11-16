import { EventEmitter } from 'events';
import { Config } from '~common/types';
import { EventErrorPayload } from './payloads';

export class UserErrorEvent extends EventEmitter<Record<'user.error', [EventErrorPayload, Config, string]>> {
  constructor() {
    super();
  }

  emitErrorEvent([
    payload,
    config,
    repositoryUrl
  ]: [
    EventErrorPayload,
    Config,
    string
  ]): void {
    this.emit('user.error', payload, config, repositoryUrl);
  }

  onErrorEvent(listener: (payload: [EventErrorPayload, Config, string]) => void): void {
    this.on('user.error', (payload, config, repositoryUrl) => listener([payload, config, repositoryUrl]));
  }
}
