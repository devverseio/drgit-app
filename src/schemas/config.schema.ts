import { z } from 'zod';
import { Profile, SupportedModel, Tone } from '~common/enums';

const ignoreSchema = z.object({
  ignore: z.object({
    label: z.array(z.string()),
    title: z.array(z.string()),
    branch: z.array(z.string())
  })
});

const stopOnSchema = z.object({
  'stop-on': z.object({
    closed: z.boolean(),
    locked: z.boolean(),
    merged: z.boolean()
  })
});

const enabledSchema = z.object({
  enabled: z.boolean()
});

const profileToneSchema = z.object({
  profile: z.nativeEnum(Profile),
  tone: z.nativeEnum(Tone)
});

const reviewSchema = z.object({
  review: z.object({}).merge(enabledSchema).merge(profileToneSchema).merge(stopOnSchema).merge(ignoreSchema)
});

const summarySchema = z.object({
  summary: z.object({}).merge(enabledSchema).merge(profileToneSchema).merge(stopOnSchema).merge(ignoreSchema)
});

const chatSchema = z.object({
  chat: z
    .object({
      auto: z.boolean()
    })
    .merge(enabledSchema)
    .merge(profileToneSchema)
    .merge(stopOnSchema)
    .merge(ignoreSchema)
});

export const configSchema = z
  .object({
    model: z.nativeEnum(SupportedModel),
    language: z.string(),
    'early-access': z.boolean()
  })
  .merge(reviewSchema)
  .merge(summarySchema)
  .merge(chatSchema)
  .strict()
  .partial();
