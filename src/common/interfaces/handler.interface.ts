import { EmitterWebhookEventName } from '@octokit/webhooks';
import { Context } from 'probot';

export interface Handler<C extends EmitterWebhookEventName> {
  handle(context: Context<C>, apiKey: string): Promise<void>;
}
