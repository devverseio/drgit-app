import { MailOptions } from 'nodemailer/lib/json-transport';

export type EventPayload = Required<Pick<MailOptions, 'subject' | 'text'>>;
