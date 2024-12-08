import { z } from 'zod';
import { Profile, Severity, Tone } from '~common/enums';

const githubHandleValidationRegex =
  /^(?:[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}|[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*(_[a-zA-Z0-9]+))$/i;
const githubHandlesSchema = z.array(
  z
    .string()
    .refine((handle) => githubHandleValidationRegex.test(handle), 'Invalid GitHub handle')
    .transform((handle) => handle.toLowerCase())
);
const baseFeatureSchema = z.object({
  enabled: z.boolean(),
  tone: z.nativeEnum(Tone).optional()
});

const featureAllowanceSchema = z.object({
  always: githubHandlesSchema.optional(),
  'contributors-only': z.boolean().optional(),
  'authors-only': z.boolean().optional(),
  never: githubHandlesSchema.optional()
});

const featureStopOnSchema = z
  .object({
    closed: z.boolean().optional(),
    locked: z.boolean().optional(),
    draft: z.boolean().optional(),
    merged: z.boolean().optional()
  })
  .partial();

const featureIgnoreSchema = z
  .object({
    labels: z.array(z.string().transform((label) => label.toLowerCase())).optional(),
    titles: z.array(z.string().transform((title) => title.toLowerCase())).optional(),
    branches: z.array(z.string().transform((branch) => branch.toLowerCase())).optional(),
    categories: z.array(z.string().transform((category) => category.toLowerCase())).optional()
  })
  .partial();

const allowanceSchema = z.object({
  issues: featureAllowanceSchema.optional(),
  discussions: featureAllowanceSchema.optional(),
  'pull-requests': featureAllowanceSchema.optional()
});

const autoChatSchema = z.object({
  issues: z.boolean().optional(),
  discussions: z.boolean().optional(),
  'pull-requests': z.boolean().optional()
});

const stopOnSchema = z.object({
  issues: featureStopOnSchema.omit({ merged: true }).partial().optional(),
  discussions: featureStopOnSchema.omit({ draft: true, merged: true }).partial().optional(),
  'pull-requests': featureStopOnSchema.optional()
});

const ignoreSchema = z.object({
  issues: featureIgnoreSchema.omit({ categories: true, branches: true }).optional(),
  discussions: featureIgnoreSchema.omit({ labels: true, branches: true }).optional(),
  'pull-requests': featureIgnoreSchema.omit({ categories: true }).optional()
});

const profileSchema = z
  .object({
    profile: z.nativeEnum(Profile)
  })
  .partial();

const debugSchema = z
  .object({
    enabled: z.boolean(),
    integrations: z
      .object({
        email: z
          .object({
            enabled: z.boolean().optional(),
            severities: z.array(z.nativeEnum(Severity)).optional(),
            owners: z.array(z.string().email()).optional()
          })
          .partial()
      })
      .optional()
  })
  .partial();

const reviewSchema = z.object({
  review: baseFeatureSchema
    .merge(
      z.object({
        allow: allowanceSchema.omit({ discussions: true, issues: true }),
        'stop-on': stopOnSchema.omit({ discussions: true, issues: true }),
        ignore: ignoreSchema.omit({ discussions: true, issues: true }),
        tools: profileSchema,
        'path-based-instructions': z
          .array(
            z.object({
              path: z.string(),
              instructions: z.string()
            })
          )
          .optional()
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

const diagramSchema = z.object({
  diagram: baseFeatureSchema
    .merge(
      z.object({
        allow: allowanceSchema.omit({ discussions: true, issues: true }),
        'stop-on': stopOnSchema.omit({ discussions: true, issues: true }),
        ignore: ignoreSchema.omit({ discussions: true, issues: true }).partial()
      })
    )
    .partial()
});

const walkthroughSchema = z.object({
  walkthrough: baseFeatureSchema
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
        auto: autoChatSchema
      })
    )
    .partial()
});

const earlyAccessSchema = z.object({
  enabled: z.boolean().optional()
  // "features": z.array(z.nativeEnum())
});

// Main config schema
export const configSchema = z
  .object({
    debug: debugSchema,
    language: z.string(),
    'early-access': earlyAccessSchema
  })
  .merge(reviewSchema)
  .merge(walkthroughSchema)
  .merge(summarySchema)
  .merge(diagramSchema)
  .merge(chatSchema)
  .partial()
  .strict();
