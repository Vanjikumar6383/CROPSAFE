/**
 * ============================================================================
 * WildGuard Shared Domain Types & REST API Contracts
 * ============================================================================
 * Single source of truth shared between backend API routes, frontend-core,
 * and frontend-community workers.
 * ============================================================================
 */

// -----------------------------------------------------------------------------
// Domain Enums & Literal Unions
// -----------------------------------------------------------------------------

export type UserRole = 'farmer' | 'admin';

export type AnimalType =
  | 'Elephant'
  | 'Wild Boar'
  | 'Leopard'
  | 'Deer'
  | 'Bear'
  | 'Monkey'
  | 'Other';

export const ANIMAL_TYPES: readonly AnimalType[] = [
  'Elephant',
  'Wild Boar',
  'Leopard',
  'Deer',
  'Bear',
  'Monkey',
  'Other',
] as const;

export type PrecautionCategory = AnimalType | 'General';

export type ReportStatus =
  | 'Unverified'
  | 'Community Confirmed'
  | 'Resolved'
  | 'False Report'
  | 'Expired';

export const REPORT_STATUSES: readonly ReportStatus[] = [
  'Unverified',
  'Community Confirmed',
  'Resolved',
  'False Report',
  'Expired',
] as const;

export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export type NotificationType =
  | 'wildlife_alert'
  | 'community_confirmation'
  | 'report_resolved'
  | 'safety_announcement';

export type PushStatus = 'pending' | 'sent' | 'failed' | 'skipped';

export type ConfirmationType =
  | 'still_present'
  | 'no_longer_seen'
  | 'incorrect_or_duplicate';

export type MovementDirection =
  | 'North'
  | 'Northeast'
  | 'East'
  | 'Southeast'
  | 'South'
  | 'Southwest'
  | 'West'
  | 'Northwest'
  | 'Stationary'
  | 'Unknown';

// -----------------------------------------------------------------------------
// Core Entities & Privacy-Safe DTOs
// -----------------------------------------------------------------------------

export interface UserPublic {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  village: string;
  district: string;
  state: string;
  pincode: string;
  preferred_language: string;
  role: UserRole;
  is_verified: boolean;
  is_active: boolean;
  push_enabled: boolean;
  created_at: string;
}

export interface Farm {
  id: string;
  user_id: string;
  farm_name: string;
  latitude: number;
  longitude: number;
  location_consent: boolean;
  is_primary: boolean;
  created_at: string;
}

/**
 * Privacy guarantee (Sections 5, 10, 11, 15):
 * Public/community report DTOs NEVER expose reporter_phone, reporter_email,
 * or private registered farm coordinates of other farmers.
 */
export interface WildlifeReportPublic {
  id: string;
  reporter_id: string;
  reporter_name: string;
  animal_type: AnimalType;
  animal_count: number;
  latitude: number;
  longitude: number;
  location_name: string | null;
  village: string | null;
  movement_direction: string | null;
  description: string | null;
  image_url: string | null;
  reported_at: string;
  status: ReportStatus;
  created_at: string;
  expires_at: string;
  /** Calculated relative to the authenticated farmer's nearest farm (null if no farm or admin). */
  distance_km: number | null;
  /** Proximity + species/recurrence/age calculated risk (never framed as movement prediction). */
  risk_level: RiskLevel | null;
  confirmations: {
    still_present: number;
    no_longer_seen: number;
    incorrect_or_duplicate: number;
    user_confirmation: ConfirmationType | null;
  };
}

export interface WildlifeReportDetail extends WildlifeReportPublic {
  safety_precautions: SafetyPrecaution[];
  emergency_contacts: EmergencyContactsSetting;
}

export interface NearbyAlertItem {
  notification_id: string | null;
  report_id: string;
  animal_type: AnimalType;
  animal_count: number;
  location_name: string | null;
  village: string | null;
  latitude: number;
  longitude: number;
  reported_at: string;
  expires_at: string;
  status: ReportStatus;
  farm_id: string;
  farm_name: string;
  distance_km: number;
  risk_level: RiskLevel;
  risk_explanation: string;
  safety_precautions: SafetyPrecaution[];
}

export interface NotificationItem {
  id: string;
  user_id: string;
  report_id: string | null;
  notification_type: NotificationType;
  risk_level: RiskLevel;
  distance_km: number | null;
  message: string;
  is_read: boolean;
  push_status: PushStatus;
  created_at: string;
  report_summary?: {
    animal_type: AnimalType;
    location_name: string | null;
    village: string | null;
    status: ReportStatus;
    reported_at: string;
    latitude: number;
    longitude: number;
  } | null;
}

export interface ReportConfirmationItem {
  id: string;
  report_id: string;
  user_id: string;
  user_name: string;
  confirmation_type: ConfirmationType;
  notes: string | null;
  created_at: string;
}

export interface SafetyPrecaution {
  id: string;
  animal_type: PrecautionCategory;
  precaution_title: string;
  precaution_description: string;
  display_order: number;
  is_active: boolean;
  updated_at: string;
}

// -----------------------------------------------------------------------------
// Admin Settings Shapes
// -----------------------------------------------------------------------------

export interface RiskThresholdsSetting {
  high_max_km: number;
  medium_max_km: number;
  low_max_km: number;
  alert_radius_km: number;
  high_risk_species: AnimalType[];
  recurring_window_hours: number;
  recurring_min_count: number;
  high_count_escalation_threshold: number;
}

export interface ReportExpirationSetting {
  default_expiration_hours: number;
  auto_expire_enabled: boolean;
}

export interface NotificationSettings {
  in_app_enabled: boolean;
  push_enabled: boolean;
  sms_enabled: boolean;
  prevent_duplicate_alerts: boolean;
}

export interface EmergencyContactItem {
  id: string;
  label: string;
  department: string;
  phone: string;
  region: string;
  notes?: string;
}

export interface EmergencyContactsSetting {
  is_configured: boolean;
  notice: string;
  contacts: EmergencyContactItem[];
}

export interface AdminSettingsMap {
  risk_thresholds: RiskThresholdsSetting;
  report_expiration: ReportExpirationSetting;
  notification_settings: NotificationSettings;
  emergency_contacts: EmergencyContactsSetting;
}

// -----------------------------------------------------------------------------
// Standard API Error & Pagination Wrappers
// -----------------------------------------------------------------------------

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: Record<string, string[]>;
}

// -----------------------------------------------------------------------------
// REST API Endpoint Contracts (Request & Response Types)
// -----------------------------------------------------------------------------

// 1. Auth
export interface RegisterRequest {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  village: string;
  district: string;
  state: string;
  pincode: string;
  preferred_language: string;
  farm: {
    farm_name: string;
    latitude: number;
    longitude: number;
    location_consent: boolean;
  };
}
export interface AuthSessionResponse {
  user: UserPublic;
  farms: Farm[];
}

export interface LoginRequest {
  identifier: string; // email or mobile number
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}
export interface ForgotPasswordResponse {
  message: string;
  /** Returned only when running in local dev without SMTP configured. */
  dev_reset_token?: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}
export interface MessageResponse {
  message: string;
}

// 2. Profile & Push Subscription
export interface UpdateProfileRequest {
  full_name?: string;
  phone?: string;
  village?: string;
  district?: string;
  state?: string;
  pincode?: string;
  preferred_language?: string;
}
export interface ProfileResponse {
  user: UserPublic;
}

export interface PushSubscriptionRequest {
  subscription: {
    endpoint: string;
    expirationTime?: number | null;
    keys: {
      p256dh: string;
      auth: string;
    };
  };
}

// 3. Farms
export interface FarmsListResponse {
  farms: Farm[];
}
export interface CreateFarmRequest {
  farm_name: string;
  latitude: number;
  longitude: number;
  location_consent: boolean;
  is_primary?: boolean;
}
export interface UpdateFarmRequest {
  farm_name?: string;
  latitude?: number;
  longitude?: number;
  is_primary?: boolean;
}
export interface FarmResponse {
  farm: Farm;
}

// 4. Wildlife Reports & Confirmations
export interface ReportsListQuery {
  animal_type?: AnimalType;
  village?: string;
  date_from?: string;
  date_to?: string;
  risk_level?: RiskLevel;
  status?: ReportStatus;
  mine?: boolean;
  limit?: number;
  offset?: number;
}
export interface ReportsListResponse {
  reports: WildlifeReportPublic[];
  total: number;
}

export interface CreateReportRequest {
  animal_type: AnimalType;
  animal_count: number;
  latitude: number;
  longitude: number;
  location_name?: string;
  village?: string;
  reported_at?: string;
  movement_direction?: string;
  description?: string;
  image_url?: string;
}
export interface CreateReportResponse {
  report: WildlifeReportDetail;
  alerts_dispatched: number;
  push_sent: number;
  push_failed: number;
}

export interface ReportDetailResponse {
  report: WildlifeReportDetail;
  confirmations_history: ReportConfirmationItem[];
}

export interface UpdateReportRequest {
  animal_count?: number;
  movement_direction?: string;
  description?: string;
  location_name?: string;
  status?: Extract<ReportStatus, 'Resolved'>;
}

export interface CreateConfirmationRequest {
  confirmation_type: ConfirmationType;
  notes?: string;
}
export interface CreateConfirmationResponse {
  confirmation: ReportConfirmationItem;
  updated_status: ReportStatus;
  confirmations: WildlifeReportPublic['confirmations'];
}

export interface UploadSightingImageResponse {
  image_url: string;
}

// 5. Alerts & Dashboard
export interface NearbyAlertsResponse {
  alerts: NearbyAlertItem[];
  radius_km: number;
  has_registered_farm: boolean;
}

export interface DashboardSummaryResponse {
  stats: {
    total_reports: number;
    active_nearby_alerts: number;
    high_risk_reports: number;
    my_reports: number;
    community_farmers: number;
  };
  recent_activity: WildlifeReportPublic[];
  nearby_alerts: NearbyAlertItem[];
  has_registered_farm: boolean;
  primary_farm: Farm | null;
}

// 6. Notifications
export interface NotificationsListResponse {
  notifications: NotificationItem[];
  unread_count: number;
  push_enabled: boolean;
}
export interface NotificationReadResponse {
  notification: NotificationItem;
  unread_count: number;
}
export interface MarkAllReadResponse {
  marked_count: number;
  unread_count: number;
}

// 7. Safety Precautions
export interface SafetyPrecautionsResponse {
  precautions: SafetyPrecaution[];
  general_precautions: SafetyPrecaution[];
  emergency_contacts: EmergencyContactsSetting;
}

// 8. Admin Endpoints
export interface AdminOverviewResponse {
  stats: {
    total_farmers: number;
    active_farmers: number;
    total_reports: number;
    active_reports: number;
    confirmed_reports: number;
    false_reports: number;
  };
  reports_by_species: Array<{ animal_type: AnimalType; count: number }>;
  high_risk_locations: Array<{
    village: string;
    active_count: number;
    latest_reported_at: string;
  }>;
  village_stats: Array<{
    village: string;
    district: string;
    total_reports: number;
    active_reports: number;
    farmer_count: number;
  }>;
}

export interface AdminReportUpdateRequest {
  status: ReportStatus;
}

export interface AdminFarmersListResponse {
  farmers: Array<
    UserPublic & {
      farm_count: number;
      report_count: number;
    }
  >;
}

export interface AdminFarmerUpdateRequest {
  is_verified?: boolean;
  is_active?: boolean;
  role?: UserRole;
}

export interface CreateSafetyPrecautionRequest {
  animal_type: PrecautionCategory;
  precaution_title: string;
  precaution_description: string;
  display_order?: number;
  is_active?: boolean;
}

export interface UpdateSafetyPrecautionRequest {
  animal_type?: PrecautionCategory;
  precaution_title?: string;
  precaution_description?: string;
  display_order?: number;
  is_active?: boolean;
}

export interface UpdateAdminSettingsRequest {
  risk_thresholds?: Partial<RiskThresholdsSetting>;
  report_expiration?: Partial<ReportExpirationSetting>;
  notification_settings?: Partial<NotificationSettings>;
  emergency_contacts?: EmergencyContactsSetting;
}

export interface AdminAnnouncementRequest {
  title: string;
  message: string;
  risk_level: RiskLevel;
  village?: string;
}

// -----------------------------------------------------------------------------
// Canonical Route Registry (Contract Reference)
// -----------------------------------------------------------------------------

export const API_ENDPOINTS = {
  AUTH: {
    REGISTER: 'POST /api/auth/register',
    LOGIN: 'POST /api/auth/login',
    LOGOUT: 'POST /api/auth/logout',
    FORGOT_PASSWORD: 'POST /api/auth/forgot-password',
    RESET_PASSWORD: 'POST /api/auth/reset-password',
    ME: 'GET /api/auth/me',
  },
  PROFILE: {
    GET: 'GET /api/profile',
    UPDATE: 'PATCH /api/profile',
    SAVE_PUSH: 'POST /api/profile/push-subscription',
    DELETE_PUSH: 'DELETE /api/profile/push-subscription',
  },
  FARMS: {
    LIST: 'GET /api/farms',
    CREATE: 'POST /api/farms',
    UPDATE: 'PATCH /api/farms/[id]',
    DELETE: 'DELETE /api/farms/[id]',
  },
  REPORTS: {
    LIST: 'GET /api/reports',
    CREATE: 'POST /api/reports',
    DETAIL: 'GET /api/reports/[id]',
    UPDATE: 'PATCH /api/reports/[id]',
    CONFIRM: 'POST /api/reports/[id]/confirmations',
    UPLOAD_IMAGE: 'POST /api/uploads/sighting-image',
  },
  ALERTS: {
    NEARBY: 'GET /api/alerts',
  },
  DASHBOARD: {
    SUMMARY: 'GET /api/dashboard/summary',
  },
  NOTIFICATIONS: {
    LIST: 'GET /api/notifications',
    MARK_READ: 'PATCH /api/notifications/[id]/read',
    MARK_ALL_READ: 'POST /api/notifications/read-all',
    STREAM_SSE: 'GET /api/notifications/stream',
  },
  SAFETY: {
    LIST: 'GET /api/safety-precautions',
  },
  ADMIN: {
    OVERVIEW: 'GET /api/admin/overview',
    REPORTS_LIST: 'GET /api/admin/reports',
    REPORT_UPDATE: 'PATCH /api/admin/reports/[id]',
    FARMERS_LIST: 'GET /api/admin/farmers',
    FARMER_UPDATE: 'PATCH /api/admin/farmers/[id]',
    PRECAUTIONS_LIST: 'GET /api/admin/safety-precautions',
    PRECAUTION_CREATE: 'POST /api/admin/safety-precautions',
    PRECAUTION_UPDATE: 'PATCH /api/admin/safety-precautions/[id]',
    PRECAUTION_DELETE: 'DELETE /api/admin/safety-precautions/[id]',
    SETTINGS_GET: 'GET /api/admin/settings',
    SETTINGS_PUT: 'PUT /api/admin/settings',
    ANNOUNCEMENT_POST: 'POST /api/admin/announcements',
  },
} as const;
