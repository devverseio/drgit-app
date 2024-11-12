import { z } from 'zod';
import { Profile, SupportedModel, Tone } from '~common/enums';

const githubHandleRegex = /^(?:[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}|[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*(_[a-zA-Z0-9]+))$/i;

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

const toneSchema = z.object({
  tone: z.nativeEnum(Tone)
});

const profileSchema = z.object({
  profile: z.nativeEnum(Profile)
});

const githubHandlesSchema = z
  .array(z.string())
  .refine((value) => value.every((v) => githubHandleRegex.test(v)), 'Invalid GitHub handle');

const allowSchema = z.object({
  allow: z.object({
    always: githubHandlesSchema,
    never: githubHandlesSchema
  })
});

const reviewSchema = z.object({
  review: z
    .object({
      tools: z.object({}).merge(profileSchema)
    })
    .merge(enabledSchema)
    .merge(stopOnSchema)
    .merge(ignoreSchema)
    .merge(toneSchema)
    .merge(allowSchema)
});

const summarySchema = z.object({
  summary: z
    .object({})
    .merge(enabledSchema)
    .merge(stopOnSchema)
    .merge(ignoreSchema)
    .merge(toneSchema)
    .merge(allowSchema)
});

const chatSchema = z.object({
  chat: z
    .object({
      auto: z.boolean()
    })
    .merge(enabledSchema)
    .merge(stopOnSchema)
    .merge(ignoreSchema)
    .merge(toneSchema)
    .merge(allowSchema)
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
