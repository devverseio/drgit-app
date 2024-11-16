import { create as createHandlebars } from 'express-handlebars';
import nodemailer, { TestAccount, Transporter } from 'nodemailer';
import nodemailerExpressHandlebars, { TemplateOptions } from 'nodemailer-express-handlebars';
import Mail from 'nodemailer/lib/mailer';
import { resolve } from 'path';
import { envs } from '~common/consts';
import { Severity } from '~common/enums';
import { InternalError, SendEmailError } from '~errors';
import { isError } from '~helpers';

export class MailService {
  private static instance: MailService;
  private transporter!: Transporter;
  private testAccount!: TestAccount;

  private constructor() {}

  static async getInstance(): Promise<MailService> {
    if (!MailService.instance) {
      const instance = new MailService();

      await instance.setupTransporter();

      MailService.instance = instance;
    }

    return MailService.instance;
  }

  private async setupTransporter(): Promise<void> {
    try {
      if (envs.nodeEnv === 'development') {
        // Use Ethereal test account for development
        const testAccount = await nodemailer.createTestAccount();

        this.testAccount = testAccount;

        this.transporter = nodemailer.createTransport({
          host: testAccount.smtp.host,
          port: testAccount.smtp.port,
          secure: testAccount.smtp.secure,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass
          }
        });
      } else {
        // Use production credentials
        this.transporter = nodemailer.createTransport({
          host: envs.mail.smtp.host,
          port: envs.mail.smtp.port,
          secure: envs.mail.smtp.secure,
          auth: {
            type: 'oauth2',
            user: envs.mail.username,
            clientId: envs.mail.clientId,
            clientSecret: envs.mail.clientSecret,
            refreshToken: envs.mail.refreshToken,
            accessToken: envs.mail.accessToken,
            expires: 3600000 // one hour in milliseconds
          }
        });
      }

      const viewEngine = createHandlebars({
        extname: '.hbs',
        partialsDir: resolve(import.meta.dirname, 'views/partials'),
        defaultLayout: false
      });

      this.transporter.use(
        'compile',
        nodemailerExpressHandlebars({
          extName: '.hbs',
          viewEngine,
          viewPath: resolve(import.meta.dirname, 'views')
        })
      );
    } catch (error: unknown) {
      throw new InternalError('Failed to set up mail transporter', Severity.ERROR, isError(error) ? error : undefined);
    }
  }

  async send(to: string, subject: string, template: TemplateOptions): Promise<void> {
    const from =
      envs.nodeEnv === 'development' && this.testAccount
        ? this.testAccount.user // Use Ethereal's "from" email in development
        : envs.mail.username; // Use production email in other environments

    const mailOptions: Mail.Options & TemplateOptions = {
      from,
      to,
      subject,
      ...template
    };

    try {
      await this.transporter.sendMail(mailOptions);
    } catch (error: unknown) {
      throw new SendEmailError('Failed to send email', Severity.ERROR, isError(error) ? error : undefined);
    }
  }
}
