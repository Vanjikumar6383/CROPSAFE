'use client';

import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, Radio } from 'lucide-react';
import type { NotificationItem, NotificationType } from '@/types';
import { NotificationCard } from './NotificationCard';

export type SseConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

interface NotificationsFeedProps {
  notifications: NotificationItem[];
  unreadCount: number;
  sseState: SseConnectionState;
  isLoading: boolean;
  isMarkingAll: boolean;
  markingId: string | null;
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onOpenReport: (reportId: string) => void;
}

export function NotificationsFeed({
  notifications,
  unreadCount,
  sseState,
  isLoading,
  isMarkingAll,
  markingId,
  onMarkRead,
  onMarkAllRead,
  onOpenReport,
}: NotificationsFeedProps) {
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [typeFilter, setTypeFilter] = useState<NotificationType | 'all'>('all');

  const filtered = useMemo(() => {
    return notifications.filter((item) => {
      if (onlyUnread && item.is_read) return false;
      if (typeFilter !== 'all' && item.notification_type !== typeFilter) return false;
      return true;
    });
  }, [notifications, onlyUnread, typeFilter]);

  const sseLabel: Record<SseConnectionState, string> = {
    connected: 'Live Stream Connected',
    connecting: 'Connecting Live Stream...',
    reconnecting: 'Reconnecting Stream...',
    offline: 'Stream Disconnected',
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#262626] bg-[#0A0A0A] p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#262626] bg-[#111111] p-0.5">
            <button
              type="button"
              onClick={() => setOnlyUnread(false)}
              className={`min-h-[34px] rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                !onlyUnread
                  ? 'bg-[#FFFFFF] text-[#000000]'
                  : 'text-[#A3A3A3] hover:text-[#FFFFFF]'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyUnread(true)}
              className={`min-h-[34px] rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                onlyUnread
                  ? 'bg-[#FFFFFF] text-[#000000]'
                  : 'text-[#A3A3A3] hover:text-[#FFFFFF]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          <select
            aria-label="Filter notifications by type"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as NotificationType | 'all')
            }
            className="min-h-[38px] w-full sm:w-auto rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
          >
            <option value="all">All Notification Types</option>
            <option value="wildlife_alert">Wildlife Alerts</option>
            <option value="community_confirmation">Community Confirmations</option>
            <option value="report_resolved">Resolved Reports</option>
            <option value="safety_announcement">Safety Announcements</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              sseState === 'connected'
                ? 'border-[#FFFFFF] bg-[#111111] text-[#FFFFFF]'
                : sseState === 'reconnecting' || sseState === 'connecting'
                  ? 'border-[#D97706] bg-[#0A0A0A] text-[#D97706]'
                  : 'border-[#DC2626] bg-[#0A0A0A] text-[#DC2626]'
            }`}
          >
            <Radio className="h-3 w-3 shrink-0" />
            {sseLabel[sseState]}
          </span>

          <button
            type="button"
            disabled={unreadCount === 0 || isMarkingAll}
            onClick={onMarkAllRead}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5] disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {isMarkingAll ? 'Marking all...' : 'Mark All Read'}
          </button>
        </div>
      </div>

      {/* Feed */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-lg border border-[#262626] bg-[#111111]"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-10 text-center">
          <Bell className="mx-auto mb-3 h-8 w-8 text-[#A3A3A3]" />
          <h3 className="text-sm font-semibold text-[#FFFFFF]">
            {onlyUnread ? 'No unread notifications' : 'No notifications yet'}
          </h3>
          <p className="mt-1 text-xs text-[#A3A3A3]">
            {onlyUnread
              ? 'You are all caught up. Switch to "All" to view past alerts.'
              : 'Nearby wildlife alerts within 10 km of your registered farm will appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <NotificationCard
              key={item.id}
              notification={item}
              isMarkingRead={markingId === item.id}
              onMarkRead={onMarkRead}
              onOpenReport={onOpenReport}
            />
          ))}
        </div>
      )}
    </div>
  );
}
