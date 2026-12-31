'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/layout';
import { AlertBanner, Button } from '@/components/ui';
import { AdminNavTabs } from '@/components/admin/AdminNavTabs';
import { AdminSettingsManager } from '@/components/admin/AdminSettingsManager';
import { adminApi } from '@/lib/client-api';
import type {
  AdminAnnouncementRequest,
  AdminSettingsMap,
  CreateSafetyPrecautionRequest,
  SafetyPrecaution,
  UpdateAdminSettingsRequest,
  UpdateSafetyPrecautionRequest,
} from '@/types';

function AdminSettingsInner() {
  const [settings, setSettings] = useState<AdminSettingsMap | null>(null);
  const [precautions, setPrecautions] = useState<SafetyPrecaution[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, precautionsRes] = await Promise.all([
        adminApi.getSettings(),
        adminApi.listPrecautions(),
      ]);
      setSettings(settingsRes.settings);
      setPrecautions(precautionsRes.precautions ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load administrator safety and system settings.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (payload: UpdateAdminSettingsRequest) => {
    const res = await adminApi.updateSettings(payload);
    setSettings(res.settings);
  };

  const handleCreatePrecaution = async (
    payload: CreateSafetyPrecautionRequest
  ) => {
    const res = await adminApi.createPrecaution(payload);
    setPrecautions((prev) => [...prev, res.precaution]);
  };

  const handleUpdatePrecaution = async (
    id: string,
    payload: UpdateSafetyPrecautionRequest
  ) => {
    const res = await adminApi.updatePrecaution(id, payload);
    setPrecautions((prev) =>
      prev.map((item) => (item.id === id ? res.precaution : item))
    );
  };

  const handleDeletePrecaution = async (id: string) => {
    await adminApi.deletePrecaution(id);
    setPrecautions((prev) => prev.filter((item) => item.id !== id));
  };

  const handlePostAnnouncement = async (payload: AdminAnnouncementRequest) => {
    await adminApi.sendAnnouncement(payload);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <AdminNavTabs active="settings" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAll()}
            loading={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <AlertBanner
          variant="danger"
          title="Settings Load Error"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-12 animate-pulse rounded-lg border border-[#262626] bg-[#111111]" />
          <div className="h-72 animate-pulse rounded-lg border border-[#262626] bg-[#111111]" />
        </div>
      ) : (
        settings && (
          <AdminSettingsManager
            settings={settings}
            precautions={precautions}
            onSaveSettings={handleSaveSettings}
            onCreatePrecaution={handleCreatePrecaution}
            onUpdatePrecaution={handleUpdatePrecaution}
            onDeletePrecaution={handleDeletePrecaution}
            onPostAnnouncement={handlePostAnnouncement}
          />
        )
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <AppShell
      requiredRole="admin"
      title="Admin Safety & System Settings"
      description="Manage species safety precautions, verified emergency contacts, risk assessment thresholds, report expiration rules, and notification channels."
    >
      <AdminSettingsInner />
    </AppShell>
  );
}
