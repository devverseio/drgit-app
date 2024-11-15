import crypto from 'crypto';
import { envs } from '~common/consts';

export const hashSha256 = (apiKey: string): string =>
  crypto.createHmac('sha256', envs.hashKey).update(apiKey).digest('hex');
