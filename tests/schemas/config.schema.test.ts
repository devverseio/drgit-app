import { describe, expect, it } from 'vitest';
import { defaultConfig as validConfig } from '../../src/common/consts';
import { SupportedModel } from '../../src/common/enums';
import { Config } from '../../src/common/types';
import { configSchema } from '../../src/schemas';

describe('configSchema', () => {
  it('should validate a correct config object', () => {
    const parsed = configSchema.safeParse(validConfig);

    expect(parsed.success).toBe(true);
  });

  it('should fail if model is an invalid value', () => {
    const invalidConfig = { ...validConfig, model: 'invalid-model' };

    const parsed = configSchema.safeParse(invalidConfig);

    expect(parsed.success).toBe(false);
  });

  it('should fail if review.stop-on is an invalid value', () => {
    const invalidConfig = { ...validConfig, review: { ...validConfig.review, 'stop-on': ['invalid value'] } };

    const parsed = configSchema.safeParse(invalidConfig);

    expect(parsed.success).toBe(false);
  });

  it('should allow optional fields to be omitted', () => {
    const configWithoutChat = { ...validConfig };

    delete configWithoutChat.chat;

    const parsed = configSchema.safeParse(configWithoutChat);

    expect(parsed.success).toBe(true);
  });

  it('should handle missing optional fields inside objects gracefully', () => {
    const configWithoutOptionalFields: Partial<Config> = {
      model: SupportedModel.GPT_4_O_MINI,
      language: 'English (United States)'
    };

    const parsed = configSchema.safeParse(configWithoutOptionalFields);

    expect(parsed.success).toBe(true);
  });

  it('should reject invalid enum values in nested objects', () => {
    const invalidConfig = {
      ...validConfig,
      review: {
        ...validConfig.review,
        tools: {
          ...validConfig.review.tools,
          profile: 'invalid-profile'
        }
      }
    };

    const parsed = configSchema.safeParse(invalidConfig);

    expect(parsed.success).toBe(false);
  });

  it('should reject if "stop-on" contains non-boolean values', () => {
    const invalidConfig = {
      ...validConfig,
      review: {
        ...validConfig.review,
        'stop-on': {
          closed: 'true',
          locked: false,
          merged: true
        }
      }
    };

    const parsed = configSchema.safeParse(invalidConfig);

    expect(parsed.success).toBe(false);
  });

  it('should reject invalid GitHub handle', () => {
    const invalidConfig = {
      ...validConfig,
      review: {
        ...validConfig.review,
        allow: {
          always: ['@lorem'],
          never: ['@ipsum']
        }
      }
    };

    const parsed = configSchema.safeParse(invalidConfig);

    expect(parsed.success).toBe(false);
  });
});
