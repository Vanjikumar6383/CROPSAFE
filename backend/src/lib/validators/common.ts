import type { Response } from 'express';
import { ZodError, z } from 'zod';

export const uuidSchema = z.string().uuid('Invalid identifier format');

export const latitudeSchema = z.coerce
  .number({ invalid_type_error: 'Latitude must be a number' })
  .finite('Latitude must be a finite number')
  .min(-90, 'Latitude must be between -90 and 90')
  .max(90, 'Latitude must be between -90 and 90');

export const longitudeSchema = z.coerce
  .number({ invalid_type_error: 'Longitude must be a number' })
  .finite('Longitude must be a finite number')
  .min(-180, 'Longitude must be between -180 and 180')
  .max(180, 'Longitude must be between -180 and 180');

export function formatZodDetails(error: ZodError): Record<string, string[]> {
  const flattened = error.flatten().fieldErrors;
  const details: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(flattened)) {
    if (Array.isArray(value) && value.length > 0) {
      details[key] = value;
    }
  }
  if (error.flatten().formErrors.length > 0) {
    details._form = error.flatten().formErrors;
  }
  return details;
}

export function sendValidationError(
  res: Response,
  error: ZodError,
  fallbackMessage = 'Invalid input'
): Response {
  const details = formatZodDetails(error);
  const firstMessage = error.issues[0]?.message || fallbackMessage;
  return res.status(400).json({
    error: firstMessage,
    code: 'VALIDATION_ERROR',
    details,
  });
}

export function parseUuidParam(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const parsed = uuidSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
