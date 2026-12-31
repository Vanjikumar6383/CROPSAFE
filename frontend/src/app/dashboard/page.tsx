'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  FileText,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { AppShell, useAuth } from '@/components/layout';
import { WildlifeActivityMapView } from '@/components/maps';
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  RiskBadge,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { ApiError, dashboardApi } from '@/lib/client-api';
import type { DashboardSummaryResponse } from '@/types';

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function DashboardContent() {
  const { farms } = useAuth();
  const [data, setData] = React.useState<DashboardSummaryResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = React.useState<string | null>(
    null
  );

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardApi.summary();
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to load dashboard summary.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const statCards = data
    ? [
        {
          label: 'Total Wildlife Reports',
          value: data.stats.total_reports,
          icon: FileText,
        },
        {
          label: 'Active Nearby Alerts',
          value: data.stats.active_nearby_alerts,
          icon: Bell,
          highlight: data.stats.active_nearby_alerts > 0 ? 'warning' : undefined,
        },
        {
          label: 'High-Risk Reports',
          value: data.stats.high_risk_reports,
          icon: AlertTriangle,
          highlight: data.stats.high_risk_reports > 0 ? 'danger' : undefined,
        },
        {
          label: 'Reports Submitted by Me',
          value: data.stats.my_reports,
          icon: MapPin,
        },
        {
          label: 'Farmers in Community',
          value: data.stats.community_farmers,
          icon: Users,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {error && (
        <AlertBanner
          variant="danger"
          message={error}
          action={
            <Button variant="outline" size="sm" onClick={() => void loadDashboard()}>
              Retry
            </Button>
          }
        />
      )}

      {data && !data.has_registered_farm && (
        <AlertBanner
          variant="warning"
          title="No Registered Farm Location"
          message="Register at least one farm location to receive automatic 10 km wildlife alerts and distance-based risk calculations."
          action={
            <Link href="/farms">
              <Button variant="primary" size="sm">
                Add Farm Location
              </Button>
            </Link>
          }
        />
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Link href="/report" className="block">
          <Button variant="primary" fullWidth className="justify-start h-11">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Report Animal Sighting
          </Button>
        </Link>
        <Link href="/alerts" className="block">
          <Button variant="outline" fullWidth className="justify-start h-11">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            View Nearby Alerts
          </Button>
        </Link>
        <Link href="/map" className="block">
          <Button variant="outline" fullWidth className="justify-start h-11">
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            Open Wildlife Map
          </Button>
        </Link>
        <Link href="/safety" className="block">
          <Button variant="outline" fullWidth className="justify-start h-11">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            View Safety Precautions
          </Button>
        </Link>
      </div>

      {/* Overview Cards */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Card key={i} padding="md" className="animate-pulse">
              <div className="h-4 w-24 bg-[#111111] rounded mb-3" />
              <div className="h-7 w-12 bg-[#111111] rounded" />
            </Card>
          ))}
        </div>
      ) : (
        data && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {statCards.map((stat) => {
              const Icon = stat.icon;
              return (
                <Card key={stat.label} padding="sm" className="sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3A3A3] leading-snug">
                      {stat.label}
                    </span>
                    <Icon
                      className={[
                        'h-4 w-4 shrink-0',
                        stat.highlight === 'danger'
                          ? 'text-[#DC2626]'
                          : stat.highlight === 'warning'
                            ? 'text-[#D97706]'
                            : 'text-[#A3A3A3]',
                      ].join(' ')}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xl sm:text-2xl font-semibold text-[#FFFFFF] mt-2">
                    {stat.value}
                  </p>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* Nearby Alert Map */}
      {!loading && data && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle>Nearby Alert Map (10 km Radius)</CardTitle>
              <CardDescription>
                Shows reported sightings, 10 km alert zones, and your own farm
                location. Other farmers&apos; farm coordinates remain private.
              </CardDescription>
            </div>
            <Link href="/map" className="self-start sm:self-auto">
              <Button variant="outline" size="sm">
                Full Map View
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <WildlifeActivityMapView
              reports={data.recent_activity}
              farmLocation={data.primary_farm}
              farms={farms}
              selectedReportId={selectedReportId}
              onSelectReport={(report) => setSelectedReportId(report.id)}
              show10KmCircles
            />
          </CardContent>
        </Card>
      )}

      {/* Recent Wildlife Activity */}
      {!loading && data && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle>Recent Wildlife Activity</CardTitle>
              <CardDescription>
                Sightings remain labeled as Unverified until confirmed by nearby
                farmers. Risk levels reflect calculated proximity and report
                factors, not movement predictions.
              </CardDescription>
            </div>
            <Link href="/community" className="self-start sm:self-auto">
              <Button variant="outline" size="sm">
                Community Reports
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recent_activity.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No wildlife sightings reported yet"
                  description="When farmers report wildlife sightings in your region, they will appear here with distance and proximity risk."
                  action={
                    <Link href="/report">
                      <Button variant="primary" size="sm">
                        Report Sighting
                      </Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              <>
                {/* Mobile card view */}
                <div className="md:hidden divide-y divide-[#262626]">
                  {data.recent_activity.map((report) => (
                    <div key={`m-${report.id}`} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-[#FFFFFF]">
                            {report.animal_type}{' '}
                            <span className="text-xs text-[#A3A3A3]">
                              ({report.animal_count})
                            </span>
                          </p>
                          <p className="text-xs text-[#A3A3A3] truncate">
                            {report.location_name ||
                              report.village ||
                              `${report.latitude.toFixed(4)}, ${report.longitude.toFixed(4)}`}
                          </p>
                        </div>
                        <RiskBadge risk={report.risk_level} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A3A3A3]">
                        <span>{formatDateTime(report.reported_at)}</span>
                        <span>
                          {report.distance_km !== null
                            ? `${report.distance_km.toFixed(2)} km`
                            : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <StatusBadge status={report.status} />
                        <Link href={`/map?report=${encodeURIComponent(report.id)}`}>
                          <Button variant="outline" size="sm">
                            Inspect
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop/tablet table view */}
                <div className="hidden md:block">
                  <Table className="border-0 rounded-none">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Species</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Reported Time</TableHead>
                        <TableHead>Distance from Farm</TableHead>
                        <TableHead>Calculated Risk</TableHead>
                        <TableHead>Report Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.recent_activity.map((report) => (
                        <TableRow key={report.id}>
                          <TableCell className="font-medium">
                            {report.animal_type}{' '}
                            <span className="text-xs text-[#A3A3A3]">
                              ({report.animal_count})
                            </span>
                          </TableCell>
                          <TableCell>
                            {report.location_name ||
                              report.village ||
                              `${report.latitude.toFixed(4)}, ${report.longitude.toFixed(4)}`}
                          </TableCell>
                          <TableCell className="text-xs text-[#A3A3A3] whitespace-nowrap">
                            {formatDateTime(report.reported_at)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {report.distance_km !== null
                              ? `${report.distance_km.toFixed(2)} km`
                              : '—'}
                          </TableCell>
                          <TableCell>
                            <RiskBadge risk={report.risk_level} />
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={report.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Link href={`/map?report=${encodeURIComponent(report.id)}`}>
                              <Button variant="ghost" size="sm">
                                Inspect
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell
      title="Farmer Dashboard"
      description="Monitor nearby wildlife alerts, sighting activity, and 10 km risk zones."
      actions={
        <Link href="/report">
          <Button variant="primary" size="sm">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            New Sighting Report
          </Button>
        </Link>
      }
    >
      <DashboardContent />
    </AppShell>
  );
}
