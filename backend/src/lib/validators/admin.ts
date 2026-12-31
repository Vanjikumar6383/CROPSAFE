import { z } from 'zod';
import { ANIMAL_TYPES, REPORT_STATUSES } from '@/types';

const precautionCategorySchema = z.enum([
  ...(ANIMAL_TYPES as unknown as [string, ...string[]]),
  'General',
]);

export const adminReportUpdateSchema = z.object({
  status: z.enum(REPORT_STATUSES as unknown as [string, ...string[]]),
});

export const adminFarmerUpdateSchema = z
  .object({
    is_verified: z.boolean().optional(),
    is_active: z.boolean().optional(),
    role: z.enum(['farmer', 'admin']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one farmer field must be provided',
  });

export const createPrecautionSchema = z.object({
  animal_type: precautionCategorySchema,
  precaution_title: z.string().trim().min(2, 'Title is required').max(160),
  precaution_description: z.string().trim().min(2, 'Description is required').max(1000),
  display_order: z.coerce.number().int().min(1).max(100).optional().default(1),
  is_active: z.boolean().optional().default(true),
});

export const updatePrecautionSchema = z
  .object({
    animal_type: precautionCategorySchema.optional(),
    precaution_title: z.string().trim().min(2).max(160).optional(),
    precaution_description: z.string().trim().min(2).max(1000).optional(),
    display_order: z.coerce.number().int().min(1).max(100).optional(),
    is_active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one precaution field must be provided',
  });

export const updateAdminSettingsSchema = z
  .object({
    risk_thresholds: z
      .object({
        high_max_km: z.coerce.number().positive().max(50).optional(),
        medium_max_km: z.coerce.number().positive().max(50).optional(),
        low_max_km: z.coerce.number().positive().max(100).optional(),
        alert_radius_km: z.coerce.number().positive().max(100).optional(),
        high_risk_species: z
          .array(z.enum(ANIMAL_TYPES as unknown as [string, ...string[]]))
          .optional(),
        recurring_window_hours: z.coerce.number().int().min(1).max(168).optional(),
        recurring_min_count: z.coerce.number().int().min(1).max(20).optional(),
        high_count_escalation_threshold: z.coerce.number().int().min(1).max(50).optional(),
      })
      .optional(),
    report_expiration: z
      .object({
        default_expiration_hours: z.coerce.number().int().min(1).max(720).optional(),
        auto_expire_enabled: z.boolean().optional(),
      })
      .optional(),
    notification_settings: z
      .object({
        in_app_enabled: z.boolean().optional(),
        push_enabled: z.boolean().optional(),
        sms_enabled: z.boolean().optional(),
        prevent_duplicate_alerts: z.boolean().optional(),
      })
      .optional(),
    emergency_contacts: z
      .object({
        is_configured: z.boolean(),
        notice: z.string().trim().max(500),
        contacts: z.array(
          z.object({
            id: z.string().trim().min(1).max(80),
            label: z.string().trim().min(1).max(120),
            department: z.string().trim().min(1).max(120),
            phone: z.string().trim().min(3).max(40),
            region: z.string().trim().min(1).max(120),
            notes: z.string().trim().max(300).optional(),
          })
        ),
      })
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one settings group must be provided',
  });

export const adminAnnouncementSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(140),
  message: z.string().trim().min(4, 'Announcement message is required').max(1000),
  risk_level: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('MEDIUM'),
  village: z.string().trim().max(120).optional(),
});
