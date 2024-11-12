import { z } from 'zod';
import { Profile, SupportedModel, Tone } from '~common/enums';

const profileSchema = z
  .object({
    profile: z.nativeEnum(Profile)
  })
  .partial();

const githubHandleRegex = /^(?:[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}|[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*(_[a-zA-Z0-9]+))$/i;

const githubHandlesSchema = z
  .array(z.string())
  .refine((value) => value.every((v) => githubHandleRegex.test(v)), 'Invalid GitHub handle');

const pullRequestBaseSchema = z.object({
  enabled: z.boolean(),
  'stop-on': z
    .object({
      closed: z.boolean(),
      locked: z.boolean(),
      merged: z.boolean()
    })
    .partial(),
  ignore: z
    .object({
      label: z.array(z.string()),
      title: z.array(z.string()),
      branch: z.array(z.string())
    })
    .partial(),
  tone: z.nativeEnum(Tone).optional(),
  allow: z
    .object({
      always: githubHandlesSchema,
      never: githubHandlesSchema
    })
    .partial()
});

const reviewSchema = z.object({
  review: pullRequestBaseSchema.merge(z.object({ tools: profileSchema })).partial()
});

const summarySchema = z.object({
  summary: pullRequestBaseSchema.partial()
});

const chatSchema = z.object({
  chat: pullRequestBaseSchema.merge(z.object({ auto: z.boolean() })).partial()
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
  .partial()
  .strict();
