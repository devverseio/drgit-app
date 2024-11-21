import pino, { stdSerializers, stdTimeFunctions } from 'pino';
import { envs } from '~common/consts';

export const systemLogger = pino({
  level: envs.nodeEnv === 'development' ? 'debug' : 'info',
  serializers: stdSerializers,
  timestamp: stdTimeFunctions.isoTime,
  formatters: {
    log: (object) => ({
      ...object,
      ...(envs.nodeEnv === 'development' && {
        message: `${object.timestamp} [${object.levelName}]: ${object.message}`
      })
    })
  },
  transport: {
    targets: [
      {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:standard' }
      },
      ...(envs.nodeEnv !== 'production'
        ? [
            {
              target: 'pino/file',
              options: { destination: 'logs/error.log', level: 'error', mkdir: true, append: false }
            },
            {
              target: 'pino/file',
              options: { destination: 'logs/all.log', mkdir: true, append: false }
            }
          ]
        : [])

    ]
  }
});
