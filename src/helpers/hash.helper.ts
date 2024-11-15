import crypto from 'crypto';
import { envs } from '~common/consts';

export const hashSha256 = (text: string): string =>
  crypto.createHmac('sha256', envs.hashKey).update(text).digest('hex');
