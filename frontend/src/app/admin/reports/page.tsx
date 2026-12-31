'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/layout';
import { AlertBanner, Button } from '@/components/ui';
import { AdminNavTabs } from '@/components/admin/AdminNavTabs';
import { AdminReportsTable } from '@/components/admin/AdminReportsTable';
import { ReportDetailModal } from '@/components/community/ReportDetailModal';
import { adminApi, reportsApi } from '@/lib/client-api';
import type {
  ConfirmationType,
  ReportConfirmationItem,
  ReportStatus,
  WildlifeReportDetail,
  WildlifeReportPublic,
} from '@/types';

function AdminReportsInner() {
  const router = useRouter();
  const [reports, setReports] = useState<WildlifeReportPublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Detail modal state
  const [detail, setDetail] = useState<WildlifeReportDetail | null>(null);
  const [confirmationsHistory, setConfirmationsHistory] = useState<
    ReportConfirmationItem[]
  >([]);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listReports({ limit: 100 });
      setReports(res.reports ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load wildlife reports.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleUpdateStatus = async (reportId: string, status: ReportStatus) => {
    setUpdatingId(reportId);
    setFeedback(null);
    setError(null);
    try {
      await adminApi.updateReportStatus(reportId, { status });
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status } : r))
      );
      if (detail?.id === reportId) {
        setDetail({ ...detail, status });
      }
      setFeedback(`Report status updated to "${status}".`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update report status.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleInspectReport = async (reportId: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await reportsApi.getById(reportId);
      setDetail(res.report);
      setConfirmationsHistory(res.confirmations_history ?? []);
    } catch (err) {
      setDetail(null);
      setDetailError(
        err instanceof Error ? err.message : 'Unable to load report details.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleConfirmInModal = async (
    reportId: string,
    confirmationType: ConfirmationType,
    notes?: string
  ) => {
    const res = await reportsApi.confirm(reportId, {
      confirmation_type: confirmationType,
      notes,
    });
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status: res.updated_status,
              confirmations: res.confirmations,
            }
          : r
      )
    );
    await handleInspectReport(reportId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <AdminNavTabs active="reports" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadReports()}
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
          title="Report Management Error"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      <AdminReportsTable
        reports={reports}
        isLoading={loading}
        updatingId={updatingId}
        onUpdateStatus={handleUpdateStatus}
        onInspectReport={(id) => void handleInspectReport(id)}
      />

      {(detail || detailLoading || detailError) && (
        <ReportDetailModal
          detail={detail}
          confirmationsHistory={confirmationsHistory}
          isLoading={detailLoading}
          error={detailError}
          onClose={() => {
            setDetail(null);
            setConfirmationsHistory([]);
            setDetailError(null);
          }}
          onConfirm={handleConfirmInModal}
          onOpenMap={(id) => router.push(`/map?reportId=${id}`)}
        />
      )}
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <AppShell
      requiredRole="admin"
      title="Admin Report Management"
      description="Review all wildlife sighting reports, inspect duplicate or suspicious flags, and update verification statuses."
    >
      <AdminReportsInner />
    </AppShell>
  );
}
