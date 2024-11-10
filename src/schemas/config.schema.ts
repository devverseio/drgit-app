import { z } from 'zod';
import { Profile, SupportedModel, Tone } from '~common/enums';

export const configSchema = z.object({
  model: z
    .string()
    .refine((value) => Object.values(SupportedModel).includes(value as SupportedModel), {
      message: `Invalid value, must be one of: ${Object.values(SupportedModel).join(', ')}`
    })
    .optional(),
  review: z
    .object({
      enabled: z.boolean().optional(),
      ignore: z
        .object({
          label: z.array(z.string()).optional(),
          title: z.array(z.string()).optional(),
          branch: z.array(z.string()).optional()
        })
        .optional(),
      'stop-on': z
        .object({
          closed: z.boolean().optional(),
          locked: z.boolean().optional(),
          merged: z.boolean().optional()
        })
        .optional(),
      profile: z
        .string()
        .refine((value) => Object.values(Profile).includes(value as Profile), {
          message: `Invalid value, must be one of: ${Object.values(Profile).join(', ')}`
        })
        .optional(),
      tone: z
        .string()
        .refine((value) => Object.values(Tone).includes(value as Tone), {
          message: `Invalid value, must be one of: ${Object.values(Tone).join(', ')}`
        })
        .optional()
    })
    .optional(),
  summary: z
    .object({
      enabled: z.boolean().optional(),
      ignore: z
        .object({
          label: z.array(z.string()).optional(),
          title: z.array(z.string()).optional(),
          branch: z.array(z.string()).optional()
        })
        .optional(),
      'stop-on': z
        .object({
          closed: z.boolean().optional(),
          locked: z.boolean().optional(),
          merged: z.boolean().optional()
        })
        .optional(),
      profile: z
        .string()
        .refine((value) => Object.values(Profile).includes(value as Profile), {
          message: `Invalid value, must be one of: ${Object.values(Profile).join(', ')}`
        })
        .optional(),
      tone: z
        .string()
        .refine((value) => Object.values(Tone).includes(value as Tone), {
          message: `Invalid value, must be one of: ${Object.values(Tone).join(', ')}`
        })
        .optional()
    })
    .optional(),
  chat: z
    .object({
      enabled: z.boolean().optional(),
      ignore: z
        .object({
          label: z.array(z.string()).optional(),
          title: z.array(z.string()).optional(),
          branch: z.array(z.string()).optional()
        })
        .optional(),
      'stop-on': z
        .object({
          closed: z.boolean().optional(),
          locked: z.boolean().optional(),
          merged: z.boolean().optional()
        })
        .optional(),
      auto: z.boolean().optional(),
      profile: z
        .string()
        .refine((value) => Object.values(Profile).includes(value as Profile), {
          message: `Invalid value, must be one of: ${Object.values(Profile).join(', ')}`
        })
        .optional(),
      tone: z
        .string()
        .refine((value) => Object.values(Tone).includes(value as Tone), {
          message: `Invalid value, must be one of: ${Object.values(Tone).join(', ')}`
        })
        .optional()
    })
    .optional(),
  language: z.string().optional(),
  'early-access': z.boolean().optional()
});
