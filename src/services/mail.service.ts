import handlebars from 'express-handlebars';
import nodemailer, { Transporter } from 'nodemailer';
import nodemailerExpressHandlebars, { TemplateOptions } from 'nodemailer-express-handlebars';
import Mail from 'nodemailer/lib/mailer';
import { resolve } from 'path';
import { envs } from '~common/consts';
import { Severity } from '~common/enums';
import { InternalError, SendEmailError } from '~errors';
import { isError } from '~helpers';

export class MailService {
  private static instance: MailService;
  private transporter: Transporter;

  private constructor() {
    this.transporter = this.createTransporter();
  }

  private createTransporter(): Transporter {
    try {
      const transporter = nodemailer.createTransport({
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
          expires: 1000 * 60 * 60 // one hour
        }
      });
      const viewEngine = handlebars.create({
        partialsDir: resolve(import.meta.dirname, '../views/partials/'),
        defaultLayout: false
      });
      const nodemailerHandlebars = nodemailerExpressHandlebars({
        viewEngine,
        viewPath: resolve(import.meta.dirname, '../views/emails')
      });

      transporter.use('compile', nodemailerHandlebars);

      return transporter;
    } catch (error: unknown) {
      throw new InternalError('Failed to create mail transporter', Severity.ERROR, isError(error) ? error : undefined);
    }
  }

  static getInstance(): MailService {
    if (!MailService.instance) {
      MailService.instance = new MailService();
    }

    return MailService.instance;
  }

  async send(to: string, subject: string, template: TemplateOptions): Promise<void> {
    const mailOptions: Mail.Options & TemplateOptions = {
      from: envs.mail.username,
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
