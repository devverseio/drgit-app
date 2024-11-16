import morgan from 'morgan';
import { ApplicationFunction, Probot, Server } from 'probot';
import { envs } from '~common/consts';
import { AppHandler } from '~handlers';
import { appLoggerStream } from '~loggers';

const app: ApplicationFunction = async (app) => {
  const application = new AppHandler();

  await application.init();

  application.registerEventHandlers(app);
};

const main = async (): Promise<void> => {
  const server = new Server({
    Probot: Probot.defaults({
      appId: envs.probot.appId,
      port: envs.probot.port,
      webhookPath: envs.probot.webhookPath,
      privateKey: envs.probot.privateKey,
      secret: envs.probot.secret
    })
  });

  await server.load(app);

  server.expressApp.use(
    morgan('http', {
      stream: {
        write: appLoggerStream.write.bind(appLoggerStream)
      }
    })
  );

  server.start();
};

export default main;
