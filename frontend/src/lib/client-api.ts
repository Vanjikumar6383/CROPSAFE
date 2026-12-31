import type {
  AdminAnnouncementRequest,
  AdminFarmersListResponse,
  AdminFarmerUpdateRequest,
  AdminOverviewResponse,
  AdminReportUpdateRequest,
  AdminSettingsMap,
  ApiErrorResponse,
  AuthSessionResponse,
  CreateConfirmationRequest,
  CreateConfirmationResponse,
  CreateFarmRequest,
  CreateReportRequest,
  CreateReportResponse,
  CreateSafetyPrecautionRequest,
  DashboardSummaryResponse,
  FarmResponse,
  FarmsListResponse,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  LoginRequest,
  MarkAllReadResponse,
  MessageResponse,
  NearbyAlertsResponse,
  NotificationReadResponse,
  NotificationsListResponse,
  PrecautionCategory,
  ProfileResponse,
  PushSubscriptionRequest,
  RegisterRequest,
  ReportDetailResponse,
  ReportsListQuery,
  ReportsListResponse,
  ResetPasswordRequest,
  SafetyPrecaution,
  SafetyPrecautionsResponse,
  UpdateAdminSettingsRequest,
  UpdateFarmRequest,
  UpdateProfileRequest,
  UpdateReportRequest,
  UpdateSafetyPrecautionRequest,
  UploadSightingImageResponse,
  UserPublic,
  WildlifeReportDetail,
} from '@/types';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function formatValidationDetails(
  baseError: string,
  details?: Record<string, string[]>
): string {
  if (!details || typeof details !== 'object') return baseError;
  const entries = Object.entries(details)
    .filter(([, msgs]) => Array.isArray(msgs) && msgs.length > 0)
    .map(([field, msgs]) => `${field.replace(/_/g, ' ')}: ${msgs.join(', ')}`);
  if (entries.length === 0) return baseError;
  if (!baseError || baseError.toLowerCase().includes('validation')) {
    return `${baseError || 'Validation failed'} (${entries.join('; ')})`;
  }
  return `${baseError} — ${entries.join('; ')}`;
}

function buildQueryString(
  params?: Record<string, string | number | boolean | undefined | null>
): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : '';
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = new Headers(options.headers);
  if (!isFormData && !headers.has('Content-Type') && options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      'Unable to reach the WildGuard server. Please verify the backend service is running and try again.',
      0,
      'NETWORK_ERROR'
    );
  }

  let payload: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    payload = text ? { message: text } : null;
  }

  if (!response.ok) {
    const errBody = (payload ?? {}) as Partial<ApiErrorResponse>;
    const rawMessage =
      errBody.error || `Request failed with status ${response.status}`;
    const formatted = formatValidationDetails(rawMessage, errBody.details);
    throw new ApiError(
      formatted,
      response.status,
      errBody.code,
      errBody.details
    );
  }

  return payload as T;
}

export const authApi = {
  register(data: RegisterRequest): Promise<AuthSessionResponse> {
    return apiFetch<AuthSessionResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  login(data: LoginRequest): Promise<AuthSessionResponse> {
    return apiFetch<AuthSessionResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  logout(): Promise<MessageResponse> {
    return apiFetch<MessageResponse>('/api/auth/logout', {
      method: 'POST',
    });
  },
  forgotPassword(data: ForgotPasswordRequest): Promise<ForgotPasswordResponse> {
    return apiFetch<ForgotPasswordResponse>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  resetPassword(data: ResetPasswordRequest): Promise<MessageResponse> {
    return apiFetch<MessageResponse>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  me(): Promise<AuthSessionResponse> {
    return apiFetch<AuthSessionResponse>('/api/auth/me', {
      method: 'GET',
      cache: 'no-store',
    });
  },
};

export const profileApi = {
  get(): Promise<ProfileResponse> {
    return apiFetch<ProfileResponse>('/api/profile', {
      method: 'GET',
      cache: 'no-store',
    });
  },
  update(data: UpdateProfileRequest): Promise<ProfileResponse> {
    return apiFetch<ProfileResponse>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  savePushSubscription(data: PushSubscriptionRequest): Promise<MessageResponse> {
    return apiFetch<MessageResponse>('/api/profile/push-subscription', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  deletePushSubscription(): Promise<MessageResponse> {
    return apiFetch<MessageResponse>('/api/profile/push-subscription', {
      method: 'DELETE',
    });
  },
};

export const farmsApi = {
  list(): Promise<FarmsListResponse> {
    return apiFetch<FarmsListResponse>('/api/farms', {
      method: 'GET',
      cache: 'no-store',
    });
  },
  create(data: CreateFarmRequest): Promise<FarmResponse> {
    return apiFetch<FarmResponse>('/api/farms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  update(id: string, data: UpdateFarmRequest): Promise<FarmResponse> {
    return apiFetch<FarmResponse>(`/api/farms/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  remove(id: string): Promise<MessageResponse> {
    return apiFetch<MessageResponse>(`/api/farms/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const reportsApi = {
  list(query?: ReportsListQuery): Promise<ReportsListResponse> {
    const qs = buildQueryString(
      query as Record<string, string | number | boolean | undefined>
    );
    return apiFetch<ReportsListResponse>(`/api/reports${qs}`, {
      method: 'GET',
      cache: 'no-store',
    });
  },
  create(data: CreateReportRequest): Promise<CreateReportResponse> {
    return apiFetch<CreateReportResponse>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  getById(id: string): Promise<ReportDetailResponse> {
    return apiFetch<ReportDetailResponse>(
      `/api/reports/${encodeURIComponent(id)}`,
      {
        method: 'GET',
        cache: 'no-store',
      }
    );
  },
  update(
    id: string,
    data: UpdateReportRequest
  ): Promise<{ report: WildlifeReportDetail }> {
    return apiFetch<{ report: WildlifeReportDetail }>(
      `/api/reports/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      }
    );
  },
  confirm(
    id: string,
    data: CreateConfirmationRequest
  ): Promise<CreateConfirmationResponse> {
    return apiFetch<CreateConfirmationResponse>(
      `/api/reports/${encodeURIComponent(id)}/confirmations`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },
  uploadImage(file: File): Promise<UploadSightingImageResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return apiFetch<UploadSightingImageResponse>('/api/uploads/sighting-image', {
      method: 'POST',
      body: formData,
    });
  },
};

export const alertsApi = {
  nearby(): Promise<NearbyAlertsResponse> {
    return apiFetch<NearbyAlertsResponse>('/api/alerts', {
      method: 'GET',
      cache: 'no-store',
    });
  },
};

export const dashboardApi = {
  summary(): Promise<DashboardSummaryResponse> {
    return apiFetch<DashboardSummaryResponse>('/api/dashboard/summary', {
      method: 'GET',
      cache: 'no-store',
    });
  },
};

export const notificationsApi = {
  list(params?: {
    unread?: boolean;
    limit?: number;
  }): Promise<NotificationsListResponse> {
    const qs = buildQueryString(params);
    return apiFetch<NotificationsListResponse>(`/api/notifications${qs}`, {
      method: 'GET',
      cache: 'no-store',
    });
  },
  markRead(id: string): Promise<NotificationReadResponse> {
    return apiFetch<NotificationReadResponse>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      {
        method: 'PATCH',
      }
    );
  },
  markAllRead(): Promise<MarkAllReadResponse> {
    return apiFetch<MarkAllReadResponse>('/api/notifications/read-all', {
      method: 'POST',
    });
  },
  streamUrl: '/api/notifications/stream',
};

export const safetyApi = {
  list(animalType?: PrecautionCategory): Promise<SafetyPrecautionsResponse> {
    const qs = buildQueryString(
      animalType ? { animal_type: animalType } : undefined
    );
    return apiFetch<SafetyPrecautionsResponse>(`/api/safety-precautions${qs}`, {
      method: 'GET',
      cache: 'no-store',
    });
  },
};

export const adminApi = {
  overview(): Promise<AdminOverviewResponse> {
    return apiFetch<AdminOverviewResponse>('/api/admin/overview', {
      method: 'GET',
      cache: 'no-store',
    });
  },
  listReports(query?: ReportsListQuery): Promise<ReportsListResponse> {
    const qs = buildQueryString(
      query as Record<string, string | number | boolean | undefined>
    );
    return apiFetch<ReportsListResponse>(`/api/admin/reports${qs}`, {
      method: 'GET',
      cache: 'no-store',
    });
  },
  updateReportStatus(
    id: string,
    data: AdminReportUpdateRequest
  ): Promise<{ report: WildlifeReportDetail }> {
    return apiFetch<{ report: WildlifeReportDetail }>(
      `/api/admin/reports/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      }
    );
  },
  listFarmers(params?: {
    search?: string;
    village?: string;
  }): Promise<AdminFarmersListResponse> {
    const qs = buildQueryString(params);
    return apiFetch<AdminFarmersListResponse>(`/api/admin/farmers${qs}`, {
      method: 'GET',
      cache: 'no-store',
    });
  },
  updateFarmer(
    id: string,
    data: AdminFarmerUpdateRequest
  ): Promise<{ farmer: UserPublic }> {
    return apiFetch<{ farmer: UserPublic }>(
      `/api/admin/farmers/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      }
    );
  },
  listPrecautions(
    animalType?: PrecautionCategory
  ): Promise<{ precautions: SafetyPrecaution[] }> {
    const qs = buildQueryString(
      animalType ? { animal_type: animalType } : undefined
    );
    return apiFetch<{ precautions: SafetyPrecaution[] }>(
      `/api/admin/safety-precautions${qs}`,
      {
        method: 'GET',
        cache: 'no-store',
      }
    );
  },
  createPrecaution(
    data: CreateSafetyPrecautionRequest
  ): Promise<{ precaution: SafetyPrecaution }> {
    return apiFetch<{ precaution: SafetyPrecaution }>(
      '/api/admin/safety-precautions',
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },
  updatePrecaution(
    id: string,
    data: UpdateSafetyPrecautionRequest
  ): Promise<{ precaution: SafetyPrecaution }> {
    return apiFetch<{ precaution: SafetyPrecaution }>(
      `/api/admin/safety-precautions/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      }
    );
  },
  deletePrecaution(id: string): Promise<MessageResponse> {
    return apiFetch<MessageResponse>(
      `/api/admin/safety-precautions/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    );
  },
  getSettings(): Promise<{ settings: AdminSettingsMap }> {
    return apiFetch<{ settings: AdminSettingsMap }>('/api/admin/settings', {
      method: 'GET',
      cache: 'no-store',
    });
  },
  updateSettings(
    data: UpdateAdminSettingsRequest
  ): Promise<{ settings: AdminSettingsMap }> {
    return apiFetch<{ settings: AdminSettingsMap }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  sendAnnouncement(
    data: AdminAnnouncementRequest
  ): Promise<MessageResponse & { recipients_count?: number }> {
    return apiFetch<MessageResponse & { recipients_count?: number }>(
      '/api/admin/announcements',
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },
};

export const clientApi = {
  auth: authApi,
  profile: profileApi,
  farms: farmsApi,
  reports: reportsApi,
  alerts: alertsApi,
  dashboard: dashboardApi,
  notifications: notificationsApi,
  safety: safetyApi,
  admin: adminApi,
};
