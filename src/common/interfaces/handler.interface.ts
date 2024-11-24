import { WebhookEventName } from '@octokit/webhooks-types';
import { Context } from 'probot';
import { Config } from '~common/types';

export interface Handler<Event extends WebhookEventName> {
  handle(context: Context<Event>, apiKey: string, config: Config): Promise<void>;
}
