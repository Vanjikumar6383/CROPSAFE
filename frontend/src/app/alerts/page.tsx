'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Clock,
  MapPin,
  Navigation,
  ShieldAlert,
} from 'lucide-react';
import { AppShell } from '@/components/layout';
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
  RiskBadge,
  StatusBadge,
} from '@/components/ui';
import { alertsApi, ApiError } from '@/lib/client-api';
import type { NearbyAlertsResponse } from '@/types';

function NearbyAlertsContent() {
  const [data, setData] = React.useState<NearbyAlertsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [expandedSafety, setExpandedSafety] = React.useState<Record<string, boolean>>({});

  const loadAlerts = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await alertsApi.nearby();
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to load nearby wildlife alerts.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  return (
    <div className="space-y-6">
      {error && (
        <AlertBanner
          variant="danger"
          message={error}
          action={
            <Button variant="outline" size="sm" onClick={() => void loadAlerts()}>
              Retry
            </Button>
          }
        />
      )}

      <AlertBanner
        variant="info"
        message="Alerts show reported wildlife sightings within 10 km of your registered farms. Risk levels represent calculated proximity risk (0–2 km HIGH, >2–5 km MEDIUM, >5–10 km LOW) combined with species/recurrence rules—not predictive animal tracking. Unverified sightings await community confirmation."
      />

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} padding="md" className="animate-pulse">
              <div className="h-5 w-48 bg-[#111111] rounded mb-3" />
              <div className="h-4 w-72 bg-[#111111] rounded" />
            </Card>
          ))}
        </div>
      ) : data && !data.has_registered_farm ? (
        <EmptyState
          icon={<MapPin className="h-5 w-5" />}
          title="No farm location registered"
          description="Register at least one farm location so WildGuard can calculate distances and deliver 10 km proximity alerts."
          action={
            <Link href="/farms">
              <Button variant="primary">Register Farm Location</Button>
            </Link>
          }
        />
      ) : data && data.alerts.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title={`No active alerts within ${data.radius_km} km`}
          description="There are currently no active wildlife sighting reports within 10 km of your registered farm locations."
          action={
            <Link href="/map">
              <Button variant="outline">Open Wildlife Activity Map</Button>
            </Link>
          }
        />
      ) : (
        data && (
          <div className="space-y-4">
            {data.alerts.map((alert) => {
              const isExpanded = Boolean(expandedSafety[alert.report_id]);
              return (
                <Card key={`${alert.report_id}-${alert.farm_id}`}>
                  <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base uppercase tracking-tight break-words">
                          WILDLIFE ALERT: {alert.animal_type} SIGHTING
                        </CardTitle>
                        <RiskBadge risk={alert.risk_level} />
                        <StatusBadge status={alert.status} />
                      </div>
                      <CardDescription>
                        Reported {alert.animal_count} {alert.animal_type.toLowerCase()}
                        {alert.animal_count > 1 ? 's' : ''} near{' '}
                        {alert.location_name || alert.village || 'your agricultural area'}
                      </CardDescription>
                    </div>
                    <Badge variant="solid" className="self-start sm:self-center">
                      {alert.distance_km.toFixed(2)} km from {alert.farm_name}
                    </Badge>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                      <div className="flex items-center gap-2 text-[#FFFFFF]">
                        <MapPin className="h-4 w-4 text-[#A3A3A3] shrink-0" />
                        <span>
                          {alert.location_name || alert.village || 'Pinned Location'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[#FFFFFF]">
                        <Navigation className="h-4 w-4 text-[#A3A3A3] shrink-0" />
                        <span>
                          Distance: <strong>{alert.distance_km.toFixed(2)} km</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[#FFFFFF]">
                        <Clock className="h-4 w-4 text-[#A3A3A3] shrink-0" />
                        <span>
                          Reported: {new Date(alert.reported_at).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-md bg-[#111111] border border-[#262626] text-xs text-[#FFFFFF]">
                      <span className="font-semibold">Calculated Risk Basis: </span>
                      <span className="text-[#A3A3A3]">{alert.risk_explanation}</span>
                    </div>

                    {isExpanded && alert.safety_precautions.length > 0 && (
                      <div className="p-4 rounded-md border border-[#262626] bg-[#111111] space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#FFFFFF] flex items-center gap-1.5">
                          <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
                          Recommended {alert.animal_type} Safety Precautions
                        </h4>
                        <ul className="space-y-1.5 text-sm text-[#FFFFFF]">
                          {alert.safety_precautions.map((item) => (
                            <li key={item.id} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#FFFFFF] shrink-0" />
                              <div>
                                <span className="font-medium">
                                  {item.precaution_title}:{' '}
                                </span>
                                <span className="text-[#A3A3A3]">
                                  {item.precaution_description}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 pt-1">
                      <Link
                        href={`/map?report=${encodeURIComponent(alert.report_id)}`}
                        className="w-full sm:w-auto"
                      >
                        <Button variant="primary" size="sm" fullWidth className="sm:w-auto">
                          View Location
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setExpandedSafety((prev) => ({
                            ...prev,
                            [alert.report_id]: !prev[alert.report_id],
                          }))
                        }
                        className="w-full sm:w-auto"
                      >
                        {isExpanded
                          ? 'Hide Precautions'
                          : 'Safety Instructions'}
                      </Button>
                      <Link
                        href={`/safety?species=${encodeURIComponent(alert.animal_type)}`}
                        className="w-full sm:w-auto"
                      >
                        <Button variant="ghost" size="sm" fullWidth className="sm:w-auto">
                          Full Safety Guide
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}

export default function NearbyAlertsPage() {
  return (
    <AppShell
      title="Nearby Wildlife Alerts"
      description="Real-time 10 km proximity alerts calculated for your registered farm locations."
      actions={
        <Link href="/report">
          <Button variant="primary" size="sm">
            Report Sighting
          </Button>
        </Link>
      }
    >
      <NearbyAlertsContent />
    </AppShell>
  );
}
