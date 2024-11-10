import { z } from 'zod';
import { Profile, SupportedModel, Tone } from '~common/enums';

export const configSchema = z
  .object({
    model: z.nativeEnum(SupportedModel),
    review: z.object({
      enabled: z.boolean(),
      ignore: z.object({
        label: z.array(z.string()),
        title: z.array(z.string()),
        branch: z.array(z.string())
      }),
      'stop-on': z.object({
        closed: z.boolean(),
        locked: z.boolean(),
        merged: z.boolean()
      }),
      profile: z.nativeEnum(Profile),
      tone: z.nativeEnum(Tone)
    }),
    summary: z.object({
      enabled: z.boolean(),
      ignore: z.object({
        label: z.array(z.string()),
        title: z.array(z.string()),
        branch: z.array(z.string())
      }),
      'stop-on': z.object({
        closed: z.boolean(),
        locked: z.boolean(),
        merged: z.boolean()
      }),
      profile: z.nativeEnum(Profile),
      tone: z.nativeEnum(Tone)
    }),
    chat: z.object({
      enabled: z.boolean(),
      ignore: z.object({
        label: z.array(z.string()),
        title: z.array(z.string()),
        branch: z.array(z.string())
      }),
      'stop-on': z.object({
        closed: z.boolean(),
        locked: z.boolean(),
        merged: z.boolean()
      }),
      auto: z.boolean(),
      profile: z.nativeEnum(Profile),
      tone: z.nativeEnum(Tone)
    }),
    language: z.string(),
    'early-access': z.boolean()
  })
  .strict()
  .partial();
