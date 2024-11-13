import { z } from 'zod';
import { Profile, Tone } from '~common/enums';

const profileSchema = z
  .object({
    profile: z.nativeEnum(Profile)
  })
  .partial();

const githubHandleRegex = /^(?:[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}|[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*(_[a-zA-Z0-9]+))$/i;

const githubHandlesSchema = z
  .array(z.string())
  .refine((value) => value.every((v) => githubHandleRegex.test(v)), 'Invalid GitHub handle');

const stopOnBaseSchema = z
  .object({
    issues: z
      .object({
        closed: z.boolean(),
        locked: z.boolean(),
        draft: z.boolean()
      })
      .partial(),
    discussions: z
      .object({
        closed: z.boolean(),
        locked: z.boolean()
      })
      .partial(),
    'pull-requests': z
      .object({
        closed: z.boolean(),
        locked: z.boolean(),
        merged: z.boolean(),
        draft: z.boolean()
      })
      .partial()
  })
  .partial();

const allowanceBaseSchema = z
  .object({
    issues: z
      .object({
        always: githubHandlesSchema,
        never: githubHandlesSchema
      })
      .partial(),
    discussions: z
      .object({
        always: githubHandlesSchema,
        never: githubHandlesSchema
      })
      .partial(),
    'pull-requests': z
      .object({
        always: githubHandlesSchema,
        never: githubHandlesSchema
      })
      .partial()
  })
  .partial();

const ignoreBaseSchema = z
  .object({
    issues: z
      .object({
        label: z.array(z.string()),
        title: z.array(z.string())
      })
      .partial(),
    discussions: z
      .object({
        title: z.array(z.string()),
        category: z.array(z.string())
      })
      .partial(),
    'pull-requests': z
      .object({
        label: z.array(z.string()),
        title: z.array(z.string()),
        branch: z.array(z.string())
      })
      .partial()
  })
  .partial();

const baseFeatureSchema = z.object({
  enabled: z.boolean(),
  tone: z.nativeEnum(Tone).optional()
});

const reviewSchema = z.object({
  review: baseFeatureSchema
    .merge(
      z.object({
        allow: allowanceBaseSchema.omit({ discussions: true, issues: true }),
        'stop-on': stopOnBaseSchema.omit({ discussions: true, issues: true }),
        ignore: ignoreBaseSchema.omit({ discussions: true, issues: true }),
        tools: profileSchema
      })
    )
    .partial()
});

const summarySchema = z.object({
  summary: baseFeatureSchema
    .merge(
      z.object({
        allow: allowanceBaseSchema.omit({ discussions: true, issues: true }),
        'stop-on': stopOnBaseSchema.omit({ discussions: true, issues: true }),
        ignore: ignoreBaseSchema.omit({ discussions: true, issues: true }).partial()
      })
    )
    .partial()
});

const chatTriggerSchema = z.object({
  trigger: z
    .object({
      discussions: z.boolean(),
      reviews: z.boolean(),
      issues: z.boolean()
    })
    .partial()
});

const chatSchema = z.object({
  chat: baseFeatureSchema
    .merge(chatTriggerSchema)
    .merge(
      z.object({
        allow: allowanceBaseSchema,
        'stop-on': stopOnBaseSchema,
        ignore: ignoreBaseSchema,
        auto: z.boolean()
      })
    )
    .partial()
});

export const configSchema = z
  .object({
    language: z.string(),
    'early-access': z.boolean()
  })
  .merge(reviewSchema)
  .merge(summarySchema)
  .merge(chatSchema)
  .partial()
  .strict();
