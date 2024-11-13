import { z } from 'zod';
import { Profile, Tone } from '~common/enums';

const githubHandleRegex = /^(?:[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}|[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*(_[a-zA-Z0-9]+))$/i;
const githubHandlesSchema = z
  .array(z.string())
  .refine((value) => value.every((v) => githubHandleRegex.test(v)), 'Invalid GitHub handle');

const baseFeatureSchema = z.object({
  enabled: z.boolean(),
  tone: z.nativeEnum(Tone).optional()
});

const allowanceSchema = z.object({
  issues: z
    .object({
      always: githubHandlesSchema.optional(),
      never: githubHandlesSchema.optional()
    })
    .optional(),
  discussions: z
    .object({
      always: githubHandlesSchema.optional(),
      never: githubHandlesSchema.optional()
    })
    .optional(),
  'pull-requests': z
    .object({
      always: githubHandlesSchema.optional(),
      never: githubHandlesSchema.optional()
    })
    .optional()
});

const stopOnSchema = z.object({
  issues: z
    .object({
      closed: z.boolean().optional(),
      locked: z.boolean().optional(),
      draft: z.boolean().optional()
    })
    .optional(),
  discussions: z
    .object({
      closed: z.boolean().optional(),
      locked: z.boolean().optional()
    })
    .optional(),
  'pull-requests': z
    .object({
      closed: z.boolean().optional(),
      locked: z.boolean().optional(),
      merged: z.boolean().optional(),
      draft: z.boolean().optional()
    })
    .optional()
});

const ignoreSchema = z.object({
  issues: z
    .object({
      label: z.array(z.string()).optional(),
      title: z.array(z.string()).optional()
    })
    .optional(),
  discussions: z
    .object({
      title: z.array(z.string()).optional(),
      category: z.array(z.string()).optional()
    })
    .optional(),
  'pull-requests': z
    .object({
      label: z.array(z.string()).optional(),
      title: z.array(z.string()).optional(),
      branch: z.array(z.string()).optional()
    })
    .optional()
});

const profileSchema = z
  .object({
    profile: z.nativeEnum(Profile)
  })
  .partial();

const reviewSchema = z.object({
  review: baseFeatureSchema
    .merge(
      z.object({
        allow: allowanceSchema.omit({ discussions: true, issues: true }),
        'stop-on': stopOnSchema.omit({ discussions: true, issues: true }),
        ignore: ignoreSchema.omit({ discussions: true, issues: true }),
        tools: profileSchema
      })
    )
    .partial()
});

const summarySchema = z.object({
  summary: baseFeatureSchema
    .merge(
      z.object({
        allow: allowanceSchema.omit({ discussions: true, issues: true }),
        'stop-on': stopOnSchema.omit({ discussions: true, issues: true }),
        ignore: ignoreSchema.omit({ discussions: true, issues: true }).partial()
      })
    )
    .partial()
});

const chatTriggerSchema = z.object({
  enabled: z
    .object({
      issues: z.boolean().optional(),
      discussions: z.boolean().optional(),
      'pull-requests': z.boolean().optional()
    })
    .partial()
});

const chatSchema = z.object({
  chat: baseFeatureSchema
    .omit({ enabled: true })
    .merge(chatTriggerSchema)
    .merge(
      z.object({
        allow: allowanceSchema,
        'stop-on': stopOnSchema,
        ignore: ignoreSchema,
        auto: z.boolean().optional()
      })
    )
    .partial()
});

// Main config schema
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
