import { Probot } from 'probot';
import { AppHandler } from '~handlers';

// TODO Pass our appLogger to Probot.logger
export default (app: Probot): void => {
  const application = new AppHandler();

  application.init();

  application.registerEventHandlers(app);
};
