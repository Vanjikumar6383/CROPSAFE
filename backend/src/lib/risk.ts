import type { PoolClient } from 'pg';
import type {
  AdminSettingsMap,
  AnimalType,
  EmergencyContactsSetting,
  NotificationSettings,
  PrecautionCategory,
  ReportExpirationSetting,
  ReportStatus,
  RiskLevel,
  RiskThresholdsSetting,
  SafetyPrecaution,
} from '@/types';

export const DEFAULT_ADMIN_SETTINGS: AdminSettingsMap = {
  risk_thresholds: {
    high_max_km: 2,
    medium_max_km: 5,
    low_max_km: 10,
    alert_radius_km: 10,
    high_risk_species: ['Elephant', 'Leopard'],
    recurring_window_hours: 24,
    recurring_min_count: 2,
    high_count_escalation_threshold: 3,
  },
  report_expiration: {
    default_expiration_hours: 24,
    auto_expire_enabled: true,
  },
  notification_settings: {
    in_app_enabled: true,
    push_enabled: true,
    sms_enabled: false,
    prevent_duplicate_alerts: true,
  },
  emergency_contacts: {
    is_configured: false,
    notice:
      'No emergency phone numbers are configured yet. An administrator must add verified local Forest Department and emergency helpline contacts in Admin Safety Settings.',
    contacts: [],
  },
};

export async function getAdminSettings(client: PoolClient): Promise<AdminSettingsMap> {
  const res = await client.query(
    `SELECT setting_name, setting_value FROM admin_settings`
  );

  const settings: AdminSettingsMap = {
    risk_thresholds: { ...DEFAULT_ADMIN_SETTINGS.risk_thresholds },
    report_expiration: { ...DEFAULT_ADMIN_SETTINGS.report_expiration },
    notification_settings: { ...DEFAULT_ADMIN_SETTINGS.notification_settings },
    emergency_contacts: {
      ...DEFAULT_ADMIN_SETTINGS.emergency_contacts,
      contacts: [...DEFAULT_ADMIN_SETTINGS.emergency_contacts.contacts],
    },
  };

  for (const row of res.rows) {
    const name = String(row.setting_name);
    const value = (row.setting_value ?? {}) as Record<string, unknown>;
    if (name === 'risk_thresholds') {
      settings.risk_thresholds = {
        ...settings.risk_thresholds,
        ...(value as Partial<RiskThresholdsSetting>),
      };
    } else if (name === 'report_expiration') {
      settings.report_expiration = {
        ...settings.report_expiration,
        ...(value as Partial<ReportExpirationSetting>),
      };
    } else if (name === 'notification_settings') {
      settings.notification_settings = {
        ...settings.notification_settings,
        ...(value as Partial<NotificationSettings>),
      };
    } else if (name === 'emergency_contacts') {
      settings.emergency_contacts = {
        ...settings.emergency_contacts,
        ...(value as Partial<EmergencyContactsSetting>),
      };
    }
  }

  return settings;
}

export interface RiskAssessmentInput {
  distanceKm: number;
  animalType: AnimalType;
  animalCount: number;
  recurringCount: number;
  reportedAt: Date | string;
  status: ReportStatus;
  thresholds?: RiskThresholdsSetting;
}

export interface RiskAssessmentResult {
  risk_level: RiskLevel;
  risk_explanation: string;
}

/**
 * Rule-based + admin-configurable proximity risk assessment.
 * Base tiers: 0-2 km HIGH, >2-5 km MEDIUM, >5-10 km LOW.
 * Escalates one tier when multiple aggravating signals co-occur (group size >= threshold
 * or recurring sightings >= min_count combined with high-risk species or community confirmation).
 * Explicitly frames output as calculated proximity risk, never movement prediction.
 */
export function assessProximityRisk(input: RiskAssessmentInput): RiskAssessmentResult {
  const t = input.thresholds ?? DEFAULT_ADMIN_SETTINGS.risk_thresholds;
  const dist = Math.max(0, input.distanceKm);

  let tier: 0 | 1 | 2; // 2 = HIGH, 1 = MEDIUM, 0 = LOW
  if (dist <= t.high_max_km) {
    tier = 2;
  } else if (dist <= t.medium_max_km) {
    tier = 1;
  } else {
    tier = 0;
  }

  const factors: string[] = [`proximity ${dist.toFixed(2)} km`];
  const isHighRiskSpecies = t.high_risk_species.includes(input.animalType);
  const isLargeGroup = input.animalCount >= t.high_count_escalation_threshold;
  const isRecurring = input.recurringCount >= t.recurring_min_count;
  const isConfirmed = input.status === 'Community Confirmed';

  if (isHighRiskSpecies) {
    factors.push(`species (${input.animalType})`);
  }
  if (isLargeGroup) {
    factors.push(`group size (${input.animalCount})`);
  }
  if (isRecurring) {
    factors.push(`${input.recurringCount} recent sightings nearby`);
  }
  if (isConfirmed) {
    factors.push('community confirmed');
  }

  const reportedDate =
    input.reportedAt instanceof Date ? input.reportedAt : new Date(input.reportedAt);
  const ageHours = Math.max(0, (Date.now() - reportedDate.getTime()) / (1000 * 60 * 60));

  // Escalate only when strong aggravating conditions exist beyond single-sighting baseline
  const escalationSignals =
    (isLargeGroup ? 1 : 0) +
    (isRecurring ? 1 : 0) +
    (isHighRiskSpecies && (isLargeGroup || isRecurring || isConfirmed) ? 1 : 0);

  if (escalationSignals >= 2 && tier < 2 && dist <= t.low_max_km) {
    tier = (tier + 1) as 0 | 1 | 2;
  } else if (ageHours > 12 && !isConfirmed && !isHighRiskSpecies && tier > 0) {
    tier = (tier - 1) as 0 | 1 | 2;
    factors.push(`older unverified report (${Math.round(ageHours)}h ago)`);
  }

  const risk_level: RiskLevel = tier === 2 ? 'HIGH' : tier === 1 ? 'MEDIUM' : 'LOW';
  const statusLabel =
    input.status === 'Unverified' ? 'Unverified sighting' : `${input.status} sighting`;

  const risk_explanation = `${statusLabel}: calculated ${risk_level} proximity risk from ${factors.join(
    ', '
  )} (rule-based proximity assessment, not a movement prediction).`;

  return {
    risk_level,
    risk_explanation,
  };
}

export function mapSafetyPrecautionRow(row: Record<string, unknown>): SafetyPrecaution {
  return {
    id: String(row.id),
    animal_type: row.animal_type as PrecautionCategory,
    precaution_title: String(row.precaution_title),
    precaution_description: String(row.precaution_description),
    display_order: Number(row.display_order),
    is_active: Boolean(row.is_active),
    updated_at:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

export async function fetchSafetyPrecautionsBundle(
  client: PoolClient,
  animalType?: PrecautionCategory
): Promise<{
  precautions: SafetyPrecaution[];
  general_precautions: SafetyPrecaution[];
  emergency_contacts: EmergencyContactsSetting;
}> {
  const settings = await getAdminSettings(client);
  const res = animalType
    ? await client.query(
        `
        SELECT id, animal_type, precaution_title, precaution_description, display_order, is_active, updated_at
        FROM safety_precautions
        WHERE is_active = TRUE AND animal_type IN ($1, 'General')
        ORDER BY animal_type ASC, display_order ASC, precaution_title ASC
        `,
        [animalType]
      )
    : await client.query(
        `
        SELECT id, animal_type, precaution_title, precaution_description, display_order, is_active, updated_at
        FROM safety_precautions
        WHERE is_active = TRUE
        ORDER BY animal_type ASC, display_order ASC, precaution_title ASC
        `
      );

  const all = res.rows.map(mapSafetyPrecautionRow);
  const general_precautions = all.filter((p) => p.animal_type === 'General');
  const precautions = animalType
    ? all.filter((p) => p.animal_type === animalType)
    : all.filter((p) => p.animal_type !== 'General');

  return {
    precautions,
    general_precautions,
    emergency_contacts: settings.emergency_contacts,
  };
}
