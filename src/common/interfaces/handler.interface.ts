import { EmitterWebhookEventName } from '@octokit/webhooks';
import { Context } from 'probot';
import { Config } from '~common/types';

export interface Handler<EventName extends EmitterWebhookEventName> {
  handle(context: Context<EventName>, apiKey: string, config: Config): Promise<void>;
}
