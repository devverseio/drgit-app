import { z } from 'zod';
import { Profile, SupportedModel, Tone } from '~common/enums';

const ignoreSchema = z.object({
  label: z.array(z.string()),
  title: z.array(z.string()),
  branch: z.array(z.string())
});

const stopOnSchema = z.object({
  closed: z.boolean(),
  locked: z.boolean(),
  merged: z.boolean()
});

export const configSchema = z
  .object({
    model: z.nativeEnum(SupportedModel),
    review: z.object({
      enabled: z.boolean(),
      ignore: ignoreSchema,
      'stop-on': stopOnSchema,
      profile: z.nativeEnum(Profile),
      tone: z.nativeEnum(Tone)
    }),
    summary: z.object({
      enabled: z.boolean(),
      ignore: ignoreSchema,
      'stop-on': stopOnSchema,
      profile: z.nativeEnum(Profile),
      tone: z.nativeEnum(Tone)
    }),
    chat: z.object({
      enabled: z.boolean(),
      ignore: ignoreSchema,
      'stop-on': stopOnSchema,
      auto: z.boolean(),
      profile: z.nativeEnum(Profile),
      tone: z.nativeEnum(Tone)
    }),
    language: z.string(),
    'early-access': z.boolean()
  })
  .strict()
  .partial();
