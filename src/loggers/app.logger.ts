import { StreamOptions } from 'morgan';
import { createLogger, format, Logger, transports } from 'winston';
import { AbstractConfigSet } from 'winston/lib/winston/config';
import { envs } from '~common/consts';

const configSet: AbstractConfigSet = {
  levels: {
    error: 0,
    warn: 1,
    info: 2,
    http: 3,
    debug: 4
  },
  colors: {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    http: 'magenta',
    debug: 'blue'
  }
};

export const appLogger: Logger = createLogger({
  levels: configSet.levels,
  level: envs.nodeEnv === 'development' ? 'debug' : 'info',
  format: format.combine(
    format.timestamp(),
    envs.nodeEnv === 'production'
      ? format.json()
      : format.combine(
          format.colorize({ colors: configSet.colors }),
          format.printf(
            ({ timestamp, level, message, ...meta }) =>
              `${timestamp} [${level}]: ${message} ${Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''}`
          )
        )
  ),
  transports: envs.nodeEnv === 'production' ? [new transports.Console()] : [
          new transports.Console(),
          new transports.File({ filename: 'logs/error.log', level: 'error' }),
          new transports.File({ filename: 'logs/all.log' })
        ],
  exitOnError: false
});

export const appLoggerStream: StreamOptions = {
  write: (message: string): void => {
    appLogger.http(message.trim());
  }
};
