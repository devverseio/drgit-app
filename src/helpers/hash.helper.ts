import crypto from 'crypto';
import { envs } from '~common/consts';

export const hashApiKey = (apiKey: string): string =>
  crypto.createHmac('sha256', envs.hashKey).update(apiKey).digest('hex');
