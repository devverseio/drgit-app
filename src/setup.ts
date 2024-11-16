import { MailService } from '~services';

export const setup = async (): Promise<void> => {
  await MailService.getInstance();
};
