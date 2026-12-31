'use client';

import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileText,
  MapPin,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { AdminOverviewResponse } from '@/types';

interface AdminOverviewChartsProps {
  overview: AdminOverviewResponse;
}

export function AdminOverviewCharts({ overview }: AdminOverviewChartsProps) {
  const { stats, reports_by_species, high_risk_locations, village_stats } = overview;

  const maxSpeciesCount = Math.max(
    1,
    ...reports_by_species.map((item) => item.count)
  );

  const metricCards = [
    {
      label: 'Total Registered Farmers',
      value: stats.total_farmers,
      sub: `${stats.active_farmers} active accounts`,
      Icon: Users,
      accent: 'default' as const,
    },
    {
      label: 'Total Wildlife Reports',
      value: stats.total_reports,
      sub: `${stats.false_reports} marked false`,
      Icon: FileText,
      accent: 'default' as const,
    },
    {
      label: 'Active Reports',
      value: stats.active_reports,
      sub: 'Unverified or Community Confirmed',
      Icon: Activity,
      accent: stats.active_reports > 0 ? ('warning' as const) : ('default' as const),
    },
    {
      label: 'Community Confirmed',
      value: stats.confirmed_reports,
      sub: 'Verified by nearby farmers',
      Icon: CheckCircle2,
      accent: 'default' as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map(({ label, value, sub, Icon, accent }) => (
          <div
            key={label}
            className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-5"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#A3A3A3]">{label}</p>
              <Icon
                className={`h-4 w-4 ${
                  accent === 'warning' ? 'text-[#D97706]' : 'text-[#FFFFFF]'
                }`}
              />
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[#FFFFFF]">
              {value}
            </p>
            <p className="mt-1 text-xs text-[#A3A3A3]">{sub}</p>
          </div>
        ))}
      </div>

      {/* Species Distribution & High-Risk Locations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Species Bar Chart */}
        <section className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#FFFFFF]">
                Reports by Animal Species
              </h2>
              <p className="text-xs text-[#A3A3A3]">
                Distribution across all submitted sighting reports
              </p>
            </div>
            <ShieldAlert className="h-4 w-4 text-[#A3A3A3]" />
          </div>

          {reports_by_species.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#A3A3A3]">
              No wildlife reports submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {reports_by_species.map((row) => {
                const widthPct = Math.round((row.count / maxSpeciesCount) * 100);
                return (
                  <div key={row.animal_type} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#FFFFFF]">
                        {row.animal_type}
                      </span>
                      <span className="font-mono text-[#A3A3A3]">{row.count}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded bg-[#111111]">
                      <div
                        className="h-full rounded bg-[#FFFFFF] transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* High-Risk Locations */}
        <section className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#FFFFFF]">
                High-Activity Villages &amp; Areas
              </h2>
              <p className="text-xs text-[#A3A3A3]">
                Areas with active unverified or confirmed sightings
              </p>
            </div>
            <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
          </div>

          {high_risk_locations.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#A3A3A3]">
              No active high-risk locations at this time.
            </p>
          ) : (
            <ul className="divide-y divide-[#262626]">
              {high_risk_locations.map((loc) => (
                <li
                  key={loc.village}
                  className="flex flex-col gap-2 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <MapPin className="h-4 w-4 shrink-0 text-[#DC2626]" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#FFFFFF]">
                        {loc.village || 'Unnamed Area'}
                      </p>
                      <p className="text-[#A3A3A3]">
                        Latest:{' '}
                        {new Date(loc.latest_reported_at).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>
                  </div>
                  <span className="self-start sm:self-auto shrink-0 rounded border border-[#DC2626] bg-[#DC2626] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FFFFFF]">
                    {loc.active_count} active
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Village-Wise Report Statistics */}
      <section className="rounded-lg border border-[#262626] bg-[#0A0A0A]">
        <div className="border-b border-[#262626] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#FFFFFF]">
            Village-Wise Wildlife Activity &amp; Farmer Coverage
          </h2>
          <p className="text-xs text-[#A3A3A3]">
            Summary of registered farmers, total sightings, and active alerts per village
          </p>
        </div>

        {village_stats.length === 0 ? (
          <p className="p-6 text-center text-xs text-[#A3A3A3]">
            No village statistics available yet.
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#262626] bg-[#111111] text-[#A3A3A3]">
                  <th className="px-5 py-3 font-medium">Village</th>
                  <th className="px-5 py-3 font-medium">District</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Registered Farmers
                  </th>
                  <th className="px-5 py-3 text-right font-medium">Total Reports</th>
                  <th className="px-5 py-3 text-right font-medium">Active Reports</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {village_stats.map((row) => (
                  <tr
                    key={`${row.village}-${row.district}`}
                    className="hover:bg-[#111111]"
                  >
                    <td className="px-5 py-3 font-medium text-[#FFFFFF]">
                      {row.village || 'Unspecified'}
                    </td>
                    <td className="px-5 py-3 text-[#A3A3A3]">
                      {row.district || '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-[#FFFFFF]">
                      {row.farmer_count}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-[#FFFFFF]">
                      {row.total_reports}
                    </td>
                    <td className="px-5 py-3 text-right font-mono">
                      <span
                        className={
                          row.active_reports > 0
                            ? 'font-semibold text-[#DC2626]'
                            : 'text-[#A3A3A3]'
                        }
                      >
                        {row.active_reports}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
