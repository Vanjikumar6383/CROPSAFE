'use client';

import React from 'react';
import { AlertTriangle, Bell, BellOff, CheckCircle2 } from 'lucide-react';

export type BrowserPushPermission = 'default' | 'granted' | 'denied' | 'unsupported';

interface PushNotificationToggleProps {
  supported: boolean;
  permission: BrowserPushPermission;
  pushEnabled: boolean;
  isProcessing: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onEnable: () => Promise<void>;
  onDisable: () => Promise<void>;
}

export function PushNotificationToggle({
  supported,
  permission,
  pushEnabled,
  isProcessing,
  statusMessage,
  errorMessage,
  onEnable,
  onDisable,
}: PushNotificationToggleProps) {
  return (
    <div className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#262626] bg-[#111111] text-[#FFFFFF]">
            {pushEnabled ? (
              <Bell className="h-4 w-4" />
            ) : (
              <BellOff className="h-4 w-4 text-[#A3A3A3]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[#FFFFFF]">
              Browser Push Notifications
            </h2>
            <p className="break-words text-xs text-[#A3A3A3]">
              {!supported
                ? 'Browser push is not supported in this browser. Real-time in-app alerts remain active.'
                : permission === 'denied'
                  ? 'Browser notification permission is blocked. Enable it in browser site settings; in-app alerts remain active.'
                  : pushEnabled
                    ? 'Push alerts are active alongside real-time in-app notifications.'
                    : 'Receive instant browser alerts when wildlife is reported within 10 km of your farm.'}
            </p>
          </div>
        </div>

        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          {supported && permission !== 'denied' && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={pushEnabled ? onDisable : onEnable}
              className={`min-h-[40px] w-full sm:w-auto rounded-md px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                pushEnabled
                  ? 'border border-[#262626] bg-[#111111] text-[#FFFFFF] hover:border-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#000000] hover:bg-[#E5E5E5]'
              }`}
            >
              {isProcessing
                ? 'Updating...'
                : pushEnabled
                  ? 'Disable Push Alerts'
                  : 'Enable Push Alerts'}
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="mt-3 flex items-center gap-2 rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="mt-3 flex items-start gap-2 rounded border border-[#D97706] bg-[#0A0A0A] px-3 py-2 text-xs text-[#D97706]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {errorMessage} In-app alerts in this Notifications Centre remain fully active.
          </span>
        </div>
      )}
    </div>
  );
}
