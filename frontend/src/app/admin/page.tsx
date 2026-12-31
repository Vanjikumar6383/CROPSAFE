'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Map, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/layout';
import { AlertBanner, Button } from '@/components/ui';
import { AdminNavTabs } from '@/components/admin/AdminNavTabs';
import { AdminOverviewCharts } from '@/components/admin/AdminOverviewCharts';
import { adminApi } from '@/lib/client-api';
import type { AdminOverviewResponse } from '@/types';

function AdminOverviewInner() {
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.overview();
      setOverview(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load administrator overview.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <AdminNavTabs active="overview" />
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/map">
            <Button variant="outline" size="sm">
              <Map className="h-3.5 w-3.5" />
              Activity Map
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadOverview()}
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
          title="Could not load admin overview"
          message={error}
        />
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-lg border border-[#262626] bg-[#111111]"
            />
          ))}
        </div>
      ) : (
        overview && <AdminOverviewCharts overview={overview} />
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AppShell
      requiredRole="admin"
      title="Administrator Dashboard"
      description="Monitor community-wide wildlife activity, village-wise statistics, high-risk locations, and farmer coverage."
    >
      <AdminOverviewInner />
    </AppShell>
  );
}
