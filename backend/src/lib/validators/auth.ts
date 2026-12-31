import { z } from 'zod';
import { latitudeSchema, longitudeSchema } from './common';

const phoneRegex = /^\+?[0-9\s\-()]{7,20}$/;

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address').max(255),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, 'Please provide a valid mobile number (7-20 digits)'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  village: z.string().trim().min(1, 'Village name is required').max(120),
  district: z.string().trim().min(1, 'District is required').max(120),
  state: z.string().trim().min(1, 'State is required').max(120),
  pincode: z.string().trim().min(3, 'Pincode is required').max(12),
  preferred_language: z.string().trim().min(2).max(20).default('en'),
  farm: z.object({
    farm_name: z.string().trim().min(1, 'Primary farm name is required').max(120),
    latitude: latitudeSchema,
    longitude: longitudeSchema,
    location_consent: z.boolean().refine((val) => val === true, {
      message: 'Explicit location consent is required to register your farm location',
    }),
  }),
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Email or mobile number is required')
    .max(255),
  password: z.string().min(1, 'Password is required').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token').max(256),
  new_password: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128, 'Password is too long'),
});
