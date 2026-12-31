'use client';

import React, { useMemo, useState } from 'react';
import { Eye, Flag, MapPin, Search } from 'lucide-react';
import {
  ANIMAL_TYPES,
  REPORT_STATUSES,
  type AnimalType,
  type ReportStatus,
  type WildlifeReportPublic,
} from '@/types';
import { ReportStatusBadge } from '@/components/community/ReportStatusBadge';

interface AdminReportsTableProps {
  reports: WildlifeReportPublic[];
  isLoading: boolean;
  updatingId: string | null;
  onUpdateStatus: (reportId: string, status: ReportStatus) => Promise<void>;
  onInspectReport?: (reportId: string) => void;
}

export function AdminReportsTable({
  reports,
  isLoading,
  updatingId,
  onUpdateStatus,
  onInspectReport,
}: AdminReportsTableProps) {
  const [speciesFilter, setSpeciesFilter] = useState<AnimalType | ''>('');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (speciesFilter && r.animal_type !== speciesFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (onlyFlagged && r.confirmations.incorrect_or_duplicate === 0) return false;
      if (q) {
        const hay = [
          r.animal_type,
          r.village ?? '',
          r.location_name ?? '',
          r.reporter_name,
          r.description ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, speciesFilter, statusFilter, onlyFlagged, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#262626] bg-[#0A0A0A] p-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#A3A3A3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search village, reporter, notes..."
              className="min-h-[38px] w-full rounded-md border border-[#262626] bg-[#111111] py-1.5 pr-3 pl-8 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:border-[#FFFFFF] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by species"
            value={speciesFilter}
            onChange={(e) => setSpeciesFilter(e.target.value as AnimalType | '')}
            className="min-h-[38px] w-full sm:w-auto rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
          >
            <option value="">All Species</option>
            {ANIMAL_TYPES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ReportStatus | '')}
            className="min-h-[38px] w-full sm:w-auto rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
          >
            <option value="">All Statuses</option>
            {REPORT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <label className="inline-flex min-h-[38px] w-full sm:w-auto cursor-pointer items-center gap-2 rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF]">
            <input
              type="checkbox"
              checked={onlyFlagged}
              onChange={(e) => setOnlyFlagged(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#FFFFFF]"
            />
            Suspicious / Duplicate Flagged Only
          </label>
        </div>

        <span className="text-xs text-[#A3A3A3]">
          Showing {filtered.length} of {reports.length} reports
        </span>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-[#262626] bg-[#0A0A0A]">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-[#A3A3A3]">
            Loading wildlife reports...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#A3A3A3]">
            No reports match the current filter criteria.
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#262626] bg-[#111111] text-[#A3A3A3]">
                  <th className="px-4 py-3 font-medium">Species &amp; Count</th>
                  <th className="px-4 py-3 font-medium">Location / Village</th>
                  <th className="px-4 py-3 font-medium">Reporter</th>
                  <th className="px-4 py-3 font-medium">Reported At</th>
                  <th className="px-4 py-3 font-medium">Community Feedback</th>
                  <th className="px-4 py-3 font-medium">Current Status</th>
                  <th className="px-4 py-3 font-medium">Update Status</th>
                  <th className="px-4 py-3 text-right font-medium">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {filtered.map((report) => {
                  const flagged = report.confirmations.incorrect_or_duplicate;
                  return (
                    <tr key={report.id} className="hover:bg-[#111111]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#FFFFFF]">
                          {report.animal_type}
                        </p>
                        <p className="text-[11px] text-[#A3A3A3]">
                          Count: {report.animal_count}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-1.5">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A3A3A3]" />
                          <div>
                            <p className="font-medium text-[#FFFFFF]">
                              {report.location_name || report.village || 'Unnamed'}
                            </p>
                            {report.village && (
                              <p className="text-[11px] text-[#A3A3A3]">
                                {report.village}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#FFFFFF]">
                        {report.reporter_name}
                      </td>
                      <td className="px-4 py-3 text-[#A3A3A3]">
                        <div>
                          {new Date(report.reported_at).toLocaleString(undefined, {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </div>
                        <div className="text-[11px]">
                          Exp:{' '}
                          {new Date(report.expires_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-0.5 text-[11px]">
                          <p className="text-[#FFFFFF]">
                            Present: {report.confirmations.still_present} | Gone:{' '}
                            {report.confirmations.no_longer_seen}
                          </p>
                          {flagged > 0 && (
                            <p className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                              <Flag className="h-3 w-3" />
                              {flagged} duplicate/incorrect
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <ReportStatusBadge status={report.status} />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Change status for ${report.animal_type} report`}
                          disabled={updatingId === report.id}
                          value={report.status}
                          onChange={(e) =>
                            onUpdateStatus(report.id, e.target.value as ReportStatus)
                          }
                          className="min-h-[34px] rounded border border-[#262626] bg-[#111111] px-2 py-1 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none disabled:opacity-50"
                        >
                          {REPORT_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {onInspectReport && (
                          <button
                            type="button"
                            onClick={() => onInspectReport(report.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#262626] bg-[#111111] px-2.5 py-1 text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
