'use client';

import React from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Megaphone,
  ShieldAlert,
} from 'lucide-react';
import type { NotificationItem, NotificationType } from '@/types';
import { ReportStatusBadge, RiskBadge } from '@/components/community/ReportStatusBadge';

interface NotificationCardProps {
  notification: NotificationItem;
  isMarkingRead: boolean;
  onMarkRead: (id: string) => Promise<void>;
  onOpenReport: (reportId: string) => void;
}

const TYPE_META: Record<
  NotificationType,
  { label: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  wildlife_alert: { label: 'Nearby Wildlife Alert', Icon: ShieldAlert },
  community_confirmation: { label: 'Community Confirmation', Icon: CheckCircle2 },
  report_resolved: { label: 'Report Resolved', Icon: Check },
  safety_announcement: { label: 'Safety Announcement', Icon: Megaphone },
};

export function NotificationCard({
  notification,
  isMarkingRead,
  onMarkRead,
  onOpenReport,
}: NotificationCardProps) {
  const { label, Icon } = TYPE_META[notification.notification_type];
  const isUnread = !notification.is_read;

  return (
    <article
      className={`rounded-lg border p-4 transition-colors ${
        isUnread
          ? 'border-[#FFFFFF] bg-[#0A0A0A]'
          : 'border-[#262626] bg-[#0A0A0A]/60'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
              notification.risk_level === 'HIGH'
                ? 'border-[#DC2626] bg-[#DC2626] text-[#FFFFFF]'
                : notification.risk_level === 'MEDIUM'
                  ? 'border-[#D97706] bg-[#D97706] text-[#FFFFFF]'
                  : 'border-[#262626] bg-[#111111] text-[#FFFFFF]'
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-wide text-[#FFFFFF] uppercase">
                {label}
              </span>
              {isUnread && (
                <span className="inline-flex items-center rounded bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-semibold text-[#000000]">
                  UNREAD
                </span>
              )}
              <RiskBadge riskLevel={notification.risk_level} />
              {notification.report_summary && (
                <ReportStatusBadge status={notification.report_summary.status} />
              )}
            </div>

            <p className="mt-1.5 break-words text-sm font-medium text-[#FFFFFF]">
              {notification.message}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A3A3A3]">
              <span>
                {new Date(notification.created_at).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
              {notification.distance_km !== null && (
                <span className="font-medium text-[#FFFFFF]">
                  {Number(notification.distance_km).toFixed(1)} km from your farm
                </span>
              )}
              {notification.report_summary && (
                <span className="inline-flex items-center gap-1 break-words">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {notification.report_summary.animal_type} •{' '}
                  {notification.report_summary.location_name ||
                    notification.report_summary.village ||
                    'Reported Area'}
                </span>
              )}
              {notification.push_status === 'failed' && (
                <span className="inline-flex items-center gap-1 text-[#D97706]">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  Browser push delivery failed — retained in-app
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
          {isUnread && (
            <button
              type="button"
              disabled={isMarkingRead}
              onClick={() => onMarkRead(notification.id)}
              className="inline-flex min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-1 rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF] disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {isMarkingRead ? 'Marking...' : 'Mark Read'}
            </button>
          )}
          {notification.report_id && (
            <button
              type="button"
              onClick={() => onOpenReport(notification.report_id as string)}
              className="inline-flex min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-1 rounded-md bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5]"
            >
              Open Report
              <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
