'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AppShell, useAuth } from '@/components/layout';
import { AlertBanner, Button } from '@/components/ui';
import { AdminNavTabs } from '@/components/admin/AdminNavTabs';
import { AdminFarmersTable } from '@/components/admin/AdminFarmersTable';
import { adminApi } from '@/lib/client-api';
import type { AdminFarmersListResponse, AdminFarmerUpdateRequest } from '@/types';

function AdminFarmersInner() {
  const { user } = useAuth();
  const [farmers, setFarmers] = useState<AdminFarmersListResponse['farmers']>(
    []
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadFarmers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listFarmers();
      setFarmers(res.farmers ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load registered farmers.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFarmers();
  }, [loadFarmers]);

  const handleUpdateFarmer = async (
    farmerId: string,
    payload: AdminFarmerUpdateRequest
  ) => {
    setUpdatingId(farmerId);
    setError(null);
    setFeedback(null);
    try {
      const res = await adminApi.updateFarmer(farmerId, payload);
      setFarmers((prev) =>
        prev.map((f) =>
          f.id === farmerId
            ? {
                ...f,
                ...res.farmer,
              }
            : f
        )
      );
      setFeedback(`Updated account for ${res.farmer.full_name}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update farmer account.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <AdminNavTabs active="farmers" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadFarmers()}
            loading={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {feedback && (
        <AlertBanner
          variant="success"
          message={feedback}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {error && (
        <AlertBanner
          variant="danger"
          title="Farmer Management Error"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      <AdminFarmersTable
        farmers={farmers}
        currentAdminId={user?.id ?? ''}
        isLoading={loading}
        updatingId={updatingId}
        onUpdateFarmer={handleUpdateFarmer}
      />
    </div>
  );
}

export default function AdminFarmersPage() {
  return (
    <AppShell
      requiredRole="admin"
      title="Admin Farmer Management"
      description="Verify farmer accounts, manage active status, and review farm and report participation."
    >
      <AdminFarmersInner />
    </AppShell>
  );
}
