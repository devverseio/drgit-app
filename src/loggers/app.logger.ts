import pino from 'pino';
import { envs } from '~common/consts';

// Create Pino logger with appropriate configurations
export const appLogger = pino({
  level: envs.nodeEnv === 'development' ? 'debug' : 'info',
  // formatters: {
  //   level: (label) => {
  //     switch (label) {
  //       case 'error':
  //         return { level: 50 };
  //       case 'warn':
  //         return { level: 40 };
  //       case 'info':
  //         return { level: 30 };
  //       case 'http':
  //         return { level: 20 };
  //       case 'debug':
  //         return { level: 10 };
  //       default:
  //         return { level: 30 };
  //     }
  //   },
  //   log: (object) => {
  //     // Custom log formatting for the message
  //     if (envs.nodeEnv === 'development') {
  //       return { ...object, message: `${object.timestamp} [${object.levelName}]: ${object.message}` };
  //     }
  //     return object;
  //   }
  // },
  formatters: {
    log: (object) => {
      // Custom log formatting for the message
      if (envs.nodeEnv === 'development') {
        return { ...object, message: `${object.timestamp} [${object.levelName}]: ${object.message}` };
      }
      return object;
    }
  },
  transport: {
    targets:
      envs.nodeEnv === 'production'
        ? [{ target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } }]
        : [
            { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } },
            { target: 'pino/file', options: { destination: 'logs/error.log', level: 'error', mkdir: true } },
            { target: 'pino/file', options: { destination: 'logs/all.log', mkdir: true } }
          ]
  }
});
