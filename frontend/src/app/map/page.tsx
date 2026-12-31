'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Clock,
  Filter,
  MapPin,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { AppShell, useAuth } from '@/components/layout';
import { WildlifeActivityMapView } from '@/components/maps';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  RiskBadge,
  Select,
  StatusBadge,
} from '@/components/ui';
import { ApiError, reportsApi } from '@/lib/client-api';
import {
  ANIMAL_TYPES,
  type AnimalType,
  type RiskLevel,
  type WildlifeReportDetail,
  type WildlifeReportPublic,
} from '@/types';

function WildlifeMapInner() {
  const searchParams = useSearchParams();
  const initialReportId = searchParams.get('report');
  const { farms } = useAuth();

  const [speciesFilter, setSpeciesFilter] = React.useState<string>('');
  const [riskFilter, setRiskFilter] = React.useState<string>('');
  const [dateFrom, setDateFrom] = React.useState<string>('');
  const [dateTo, setDateTo] = React.useState<string>('');
  const [show10KmCircles, setShow10KmCircles] = React.useState<boolean>(true);

  const [reports, setReports] = React.useState<WildlifeReportPublic[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedReportId, setSelectedReportId] = React.useState<string | null>(
    initialReportId
  );
  const [selectedDetail, setSelectedDetail] =
    React.useState<WildlifeReportDetail | null>(null);
  const [detailLoading, setDetailLoading] = React.useState<boolean>(false);

  const primaryFarm = React.useMemo(
    () => farms.find((f) => f.is_primary) ?? farms[0] ?? null,
    [farms]
  );

  const loadReports = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await reportsApi.list({
        animal_type: (speciesFilter || undefined) as AnimalType | undefined,
        risk_level: (riskFilter || undefined) as RiskLevel | undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        limit: 100,
      });
      setReports(res.reports);
      if (res.reports.length > 0) {
        setSelectedReportId((prev) => {
          if (prev && res.reports.some((r) => r.id === prev)) return prev;
          if (initialReportId && res.reports.some((r) => r.id === initialReportId)) {
            return initialReportId;
          }
          return res.reports[0].id;
        });
      } else {
        setSelectedReportId(null);
        setSelectedDetail(null);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to load wildlife activity reports.'
      );
    } finally {
      setLoading(false);
    }
  }, [speciesFilter, riskFilter, dateFrom, dateTo, initialReportId]);

  React.useEffect(() => {
    void loadReports();
  }, [loadReports]);

  React.useEffect(() => {
    if (!selectedReportId) {
      setSelectedDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    reportsApi
      .getById(selectedReportId)
      .then((res) => {
        if (!cancelled) setSelectedDetail(res.report);
      })
      .catch(() => {
        if (!cancelled) setSelectedDetail(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedReportId]);

  const selectedSummary = React.useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  const activeReport = selectedDetail ?? selectedSummary;

  return (
    <div className="space-y-6">
      {error && (
        <AlertBanner
          variant="danger"
          message={error}
          action={
            <Button variant="outline" size="sm" onClick={() => void loadReports()}>
              Retry
            </Button>
          }
        />
      )}

      {/* Filters */}
      <Card padding="md">
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#FFFFFF]">
            <Filter className="h-4 w-4" aria-hidden="true" />
            <span>Map Filters</span>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#FFFFFF] cursor-pointer">
            <input
              type="checkbox"
              checked={show10KmCircles}
              onChange={(e) => setShow10KmCircles(e.target.checked)}
              className="h-4 w-4 accent-[#FFFFFF] rounded cursor-pointer"
            />
            Show 10 km Sighting Radius Circles
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <Select
            label="Animal Species"
            value={speciesFilter}
            onChange={(e) => setSpeciesFilter(e.target.value)}
            placeholder="All Species"
            options={ANIMAL_TYPES.map((t) => ({ value: t, label: t }))}
          />
          <Select
            label="Risk Level"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            placeholder="All Risk Levels"
            options={[
              { value: 'HIGH', label: 'HIGH RISK' },
              { value: 'MEDIUM', label: 'MEDIUM RISK' },
              { value: 'LOW', label: 'LOW / WATCH' },
            ]}
          />
          <Input
            label="From Date"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <Input
            label="To Date"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <Button
            variant="outline"
            onClick={() => {
              setSpeciesFilter('');
              setRiskFilter('');
              setDateFrom('');
              setDateTo('');
            }}
          >
            Reset Filters
          </Button>
        </div>
      </Card>

      {/* Map + Selected Marker Information Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <Card padding="lg" className="h-[300px] sm:h-[400px] lg:h-[460px] flex items-center justify-center">
              <p className="text-sm text-[#A3A3A3]">
                Loading wildlife sightings map...
              </p>
            </Card>
          ) : (
            <WildlifeActivityMapView
              reports={reports}
              farmLocation={primaryFarm}
              farms={farms}
              selectedReportId={selectedReportId}
              onSelectReport={(report) => setSelectedReportId(report.id)}
              show10KmCircles={show10KmCircles}
            />
          )}
          <p className="text-xs text-[#A3A3A3]">
            Privacy protection active: only reported wildlife sighting pins and
            your own registered farm coordinates are plotted on this map.
          </p>
        </div>

        {/* Marker Information Panel */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Sighting Information Panel</CardTitle>
            <CardDescription>
              Select any wildlife marker on the map to inspect details and
              species safety precautions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!activeReport ? (
              <EmptyState
                title="No sighting selected"
                description={
                  reports.length === 0
                    ? 'No wildlife sightings match the current filters.'
                    : 'Click a sighting marker on the map to view details.'
                }
              />
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-base font-semibold text-[#FFFFFF]">
                      {activeReport.animal_type}
                    </h3>
                    <p className="text-xs text-[#A3A3A3]">
                      Count: {activeReport.animal_count} animal
                      {activeReport.animal_count > 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <RiskBadge risk={activeReport.risk_level} />
                    <StatusBadge status={activeReport.status} />
                  </div>
                </div>

                <div className="space-y-2 text-sm border-t border-b border-[#262626] py-3">
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-[#A3A3A3] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-[#FFFFFF]">
                        {activeReport.location_name ||
                          activeReport.village ||
                          'Pinned Location'}
                      </p>
                      <p className="text-xs font-mono text-[#A3A3A3]">
                        {activeReport.latitude.toFixed(5)},{' '}
                        {activeReport.longitude.toFixed(5)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#FFFFFF]">
                    <Clock className="h-4 w-4 text-[#A3A3A3] shrink-0" />
                    <span>
                      Reported:{' '}
                      {new Date(activeReport.reported_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#FFFFFF]">
                    <Users className="h-4 w-4 text-[#A3A3A3] shrink-0" />
                    <span>
                      Confirmations: {activeReport.confirmations.still_present}{' '}
                      still present,{' '}
                      {activeReport.confirmations.no_longer_seen} no longer seen
                    </span>
                  </div>
                  {activeReport.distance_km !== null && (
                    <Badge variant="outline">
                      {activeReport.distance_km.toFixed(2)} km from your farm
                    </Badge>
                  )}
                </div>

                {activeReport.description && (
                  <p className="text-xs text-[#A3A3A3] leading-relaxed">
                    {activeReport.description}
                  </p>
                )}

                {activeReport.status === 'Unverified' && (
                  <AlertBanner
                    variant="warning"
                    message="Unverified sighting: reported by a farmer and awaiting community confirmation."
                  />
                )}

                {/* Safety Precautions */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#FFFFFF] flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-[#DC2626]" />
                    {activeReport.animal_type} Safety Precautions
                  </h4>
                  {detailLoading ? (
                    <p className="text-xs text-[#A3A3A3]">
                      Loading safety precautions...
                    </p>
                  ) : selectedDetail?.safety_precautions &&
                    selectedDetail.safety_precautions.length > 0 ? (
                    <ul className="space-y-1.5 text-xs text-[#FFFFFF]">
                      {selectedDetail.safety_precautions.slice(0, 5).map((p) => (
                        <li key={p.id} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#FFFFFF] shrink-0" />
                          <span>
                            <strong>{p.precaution_title}:</strong>{' '}
                            <span className="text-[#A3A3A3]">
                              {p.precaution_description}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#A3A3A3]">
                      Never approach wild animals. Keep children and livestock
                      indoors.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <Link href="/community">
                    <Button variant="primary" size="sm">
                      Confirm Presence
                    </Button>
                  </Link>
                  <Link
                    href={`/safety?species=${encodeURIComponent(
                      activeReport.animal_type
                    )}`}
                  >
                    <Button variant="outline" size="sm">
                      All Precautions
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function WildlifeMapPage() {
  return (
    <AppShell
      title="Wildlife Activity Map"
      description="Explore reported sightings, 10 km alert radius zones, and species safety instructions."
      actions={
        <Link href="/report">
          <Button variant="primary" size="sm">
            Report Sighting
          </Button>
        </Link>
      }
    >
      <React.Suspense
        fallback={<p className="text-sm text-[#A3A3A3]">Loading map...</p>}
      >
        <WildlifeMapInner />
      </React.Suspense>
    </AppShell>
  );
}
