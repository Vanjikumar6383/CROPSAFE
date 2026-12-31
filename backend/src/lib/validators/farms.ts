import { z } from 'zod';
import { latitudeSchema, longitudeSchema } from './common';

const phoneRegex = /^\+?[0-9\s\-()]{7,20}$/;

export const updateProfileSchema = z
  .object({
    full_name: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().regex(phoneRegex, 'Invalid mobile number').optional(),
    village: z.string().trim().min(1).max(120).optional(),
    district: z.string().trim().min(1).max(120).optional(),
    state: z.string().trim().min(1).max(120).optional(),
    pincode: z.string().trim().min(3).max(12).optional(),
    preferred_language: z.string().trim().min(2).max(20).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field must be provided',
  });

export const createFarmSchema = z.object({
  farm_name: z.string().trim().min(1, 'Farm name is required').max(120),
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  location_consent: z.boolean().refine((val) => val === true, {
    message: 'Explicit location consent is required to save farm coordinates',
  }),
  is_primary: z.boolean().optional().default(false),
});

export const updateFarmSchema = z
  .object({
    farm_name: z.string().trim().min(1).max(120).optional(),
    latitude: latitudeSchema.optional(),
    longitude: longitudeSchema.optional(),
    is_primary: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one farm field must be provided',
  });

export const pushSubscriptionSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url('Invalid push subscription endpoint'),
    expirationTime: z.number().nullable().optional(),
    keys: z.object({
      p256dh: z.string().min(1, 'Missing p256dh key'),
      auth: z.string().min(1, 'Missing auth key'),
    }),
  }),
});
