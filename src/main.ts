import { Probot } from 'probot';
import { AppHandler } from '~handlers';

// TODO Pass our appLogger to Probot.logger
export default async (app: Probot): Promise<void> => {
  const application = new AppHandler();

  await application.init();

  application.registerEventHandlers(app);
};
