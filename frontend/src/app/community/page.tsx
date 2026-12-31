'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, RefreshCw, Users } from 'lucide-react';
import { AppShell, useAuth } from '@/components/layout';
import { AlertBanner, Button, EmptyState } from '@/components/ui';
import { CommunityFilters } from '@/components/community/CommunityFilters';
import { CommunityReportCard } from '@/components/community/CommunityReportCard';
import { ReportDetailModal } from '@/components/community/ReportDetailModal';
import { reportsApi } from '@/lib/client-api';
import type {
  ConfirmationType,
  ReportConfirmationItem,
  ReportsListQuery,
  WildlifeReportDetail,
  WildlifeReportPublic,
} from '@/types';

const INITIAL_FILTERS: ReportsListQuery = {
  limit: 30,
  offset: 0,
};

function CommunityPageInner() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialReportId = searchParams.get('reportId');

  const [filters, setFilters] = useState<ReportsListQuery>(INITIAL_FILTERS);
  const [reports, setReports] = useState<WildlifeReportPublic[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Detail modal state
  const [selectedReportId, setSelectedReportId] = useState<string | null>(
    initialReportId
  );
  const [detail, setDetail] = useState<WildlifeReportDetail | null>(null);
  const [confirmationsHistory, setConfirmationsHistory] = useState<
    ReportConfirmationItem[]
  >([]);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadReports = useCallback(async (activeFilters: ReportsListQuery) => {
    setLoading(true);
    setError(null);
    try {
      const res = await reportsApi.list(activeFilters);
      setReports(res.reports ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load community wildlife reports.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports(filters);
  }, [filters, loadReports]);

  const loadReportDetail = useCallback(async (reportId: string) => {
    setSelectedReportId(reportId);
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
  }, []);

  useEffect(() => {
    if (initialReportId) {
      void loadReportDetail(initialReportId);
    }
  }, [initialReportId, loadReportDetail]);

  const handleConfirm = async (
    reportId: string,
    confirmationType: ConfirmationType,
    notes?: string
  ) => {
    const res = await reportsApi.confirm(reportId, {
      confirmation_type: confirmationType,
      notes,
    });

    setReports((prev) =>
      prev.map((item) =>
        item.id === reportId
          ? {
              ...item,
              status: res.updated_status,
              confirmations: res.confirmations,
            }
          : item
      )
    );

    if (selectedReportId === reportId) {
      await loadReportDetail(reportId);
    }
  };

  const handleCloseModal = () => {
    setSelectedReportId(null);
    setDetail(null);
    setConfirmationsHistory([]);
    setDetailError(null);
    if (initialReportId) {
      router.replace('/community');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#A3A3A3]">
          Community sightings protect privacy: reporter phone numbers, email
          addresses, and private farm coordinates are never shown publicly.
        </p>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadReports(filters)}
            loading={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Link href="/report">
            <Button variant="primary" size="sm">
              <Plus className="h-3.5 w-3.5" />
              Report Sighting
            </Button>
          </Link>
        </div>
      </div>

      <CommunityFilters
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(INITIAL_FILTERS)}
        totalCount={total}
      />

      {error && (
        <AlertBanner
          variant="danger"
          title="Could not load community reports"
          message={error}
        />
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-60 animate-pulse rounded-lg border border-[#262626] bg-[#111111]"
            />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No wildlife reports match your filters"
          description="Try clearing filters or submit a new sighting report if you have observed wildlife near your fields."
          action={
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFilters(INITIAL_FILTERS)}
              >
                Clear Filters
              </Button>
              <Link href="/report">
                <Button variant="primary" size="sm">
                  Report Sighting
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {reports.map((report) => (
            <CommunityReportCard
              key={report.id}
              report={report}
              currentUserId={user?.id}
              onConfirm={handleConfirm}
              onSelectReport={(id) => void loadReportDetail(id)}
              onOpenOnMap={(r) => router.push(`/map?reportId=${r.id}`)}
            />
          ))}
        </div>
      )}

      {(selectedReportId || detailLoading || detailError) && (
        <ReportDetailModal
          detail={detail}
          confirmationsHistory={confirmationsHistory}
          isLoading={detailLoading}
          error={detailError}
          onClose={handleCloseModal}
          onConfirm={handleConfirm}
          onOpenMap={(id) => router.push(`/map?reportId=${id}`)}
        />
      )}
    </div>
  );
}

export default function CommunityPage() {
  return (
    <AppShell
      title="Community Wildlife Reports"
      description="View recent wildlife sightings shared by farmers, confirm whether an animal is still present, and flag duplicate or incorrect entries."
    >
      <Suspense
        fallback={
          <div className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-8 text-center text-sm text-[#A3A3A3]">
            Loading community reports...
          </div>
        }
      >
        <CommunityPageInner />
      </Suspense>
    </AppShell>
  );
}
