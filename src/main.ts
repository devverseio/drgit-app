import { Probot } from 'probot';
import { AppHandler } from '~handlers';

// TODO Set our systemLogger to Probot
// TODO Set Redis to Probot https://probot.github.io/docs/configuration/
// TODO Handle simulating receiving webhooks https://probot.github.io/docs/simulating-webhooks/ for development
export default async (app: Probot): Promise<void> => {
  const application = new AppHandler();

  await application.init();
  application.registerEventHandlers(app);
};
