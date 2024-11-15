import crypto from 'crypto';
import { describe, expect, it, vi } from 'vitest';
import { envs } from '../../src/common/consts';
import { hashSha256 } from '../../src/helpers';

vi.mock('../../src/common/consts', () => ({
  envs: {
    hashKey: 'testHashKey'
  }
}));

describe('hashSha256 function', () => {
  const text = 'textText';
  const expectedHash = crypto.createHmac('sha256', envs.hashKey!).update(text).digest('hex');

  it('should correctly hash a text using SHA256', () => {
    const hash = hashSha256(text);

    expect(hash).toBe(expectedHash);
  });

  it('should return a 64-character string for a valid text', () => {
    const hash = hashSha256(text);

    expect(hash).toHaveLength(64);
  });

  it('should return different hashes for different texts', () => {
    const anotherText = 'anotherTextText';
    const hash1 = hashSha256(text);
    const hash2 = hashSha256(anotherText);

    expect(hash1).not.toBe(hash2);
  });

  it('should handle an empty text', () => {
    const emptyText = '';
    const hash = hashSha256(emptyText);

    expect(hash).toBe(crypto.createHmac('sha256', envs.hashKey!).update('').digest('hex'));
  });

  it('should handle special characters in the text', () => {
    const specialCharText = 'test@text#with$special!chars';
    const hash = hashSha256(specialCharText);

    expect(hash).toBe(crypto.createHmac('sha256', envs.hashKey!).update(specialCharText).digest('hex'));
  });
});
