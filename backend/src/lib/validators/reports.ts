import { z } from 'zod';
import { ANIMAL_TYPES, REPORT_STATUSES } from '@/types';
import { latitudeSchema, longitudeSchema } from './common';

export const animalTypeSchema = z.enum(
  ANIMAL_TYPES as unknown as [string, ...string[]]
);

export const reportStatusSchema = z.enum(
  REPORT_STATUSES as unknown as [string, ...string[]]
);

export const createReportSchema = z.object({
  animal_type: animalTypeSchema,
  animal_count: z.coerce
    .number({ invalid_type_error: 'Animal count must be a number' })
    .int('Animal count must be a whole number')
    .min(1, 'At least 1 animal must be reported')
    .max(500, 'Animal count cannot exceed 500'),
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  location_name: z.string().trim().max(200).optional(),
  village: z.string().trim().max(120).optional(),
  reported_at: z
    .string()
    .datetime({ offset: true, message: 'Invalid reported_at ISO timestamp' })
    .or(z.string().datetime({ message: 'Invalid reported_at ISO timestamp' }))
    .optional(),
  movement_direction: z.string().trim().max(60).optional(),
  description: z.string().trim().max(2000).optional(),
  image_url: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) =>
        val.length === 0 ||
        val.startsWith('/uploads/') ||
        val.startsWith('https://') ||
        val.startsWith('http://'),
      { message: 'Invalid image URL' }
    )
    .optional(),
});

export const updateReportSchema = z
  .object({
    animal_count: z.coerce.number().int().min(1).max(500).optional(),
    movement_direction: z.string().trim().max(60).optional(),
    description: z.string().trim().max(2000).optional(),
    location_name: z.string().trim().max(200).optional(),
    status: z.literal('Resolved').optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export const createConfirmationSchema = z.object({
  confirmation_type: z
    .enum([
      'still_present',
      'no_longer_seen',
      'incorrect_or_duplicate',
      'duplicate',
      'incorrect',
    ])
    .transform((val) =>
      val === 'duplicate' || val === 'incorrect'
        ? ('incorrect_or_duplicate' as const)
        : val
    ),
  notes: z.string().trim().max(500).optional(),
});

export const reportsQuerySchema = z.object({
  animal_type: animalTypeSchema.optional(),
  village: z.string().trim().max(120).optional(),
  date_from: z.string().trim().optional(),
  date_to: z.string().trim().optional(),
  risk_level: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  status: reportStatusSchema.optional(),
  mine: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
