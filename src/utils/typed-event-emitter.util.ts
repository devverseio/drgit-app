import EventEmitter from 'events';

type EventMap = Record<string, unknown[]>;

// Utility to create a strongly-typed EventEmitter
export class TypedEventEmitter<Events extends EventMap> extends EventEmitter {
  override emit<K extends keyof EventMap>(event: K, ...args: Events[K]): boolean {
    return super.emit(event, ...args);
  }

  override on<K extends keyof EventMap>(event: K, listener: (...args: Events[K]) => void): this {
    return super.on(event, listener);
  }

  override off<K extends keyof EventMap>(event: K, listener: (...args: Events[K]) => void): this {
    return super.off(event, listener);
  }
}
