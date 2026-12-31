'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  EyeOff,
  Flag,
  MapPin,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type { ConfirmationType, WildlifeReportPublic } from '@/types';
import { ReportStatusBadge, RiskBadge } from './ReportStatusBadge';

interface CommunityReportCardProps {
  report: WildlifeReportPublic;
  currentUserId?: string;
  onConfirm: (
    reportId: string,
    confirmationType: ConfirmationType,
    notes?: string
  ) => Promise<void>;
  onSelectReport: (reportId: string) => void;
  onOpenOnMap?: (report: WildlifeReportPublic) => void;
}

export function CommunityReportCard({
  report,
  currentUserId,
  onConfirm,
  onSelectReport,
  onOpenOnMap,
}: CommunityReportCardProps) {
  const [submittingType, setSubmittingType] = useState<ConfirmationType | null>(null);
  const [showFlagForm, setShowFlagForm] = useState(false);
  const [flagNotes, setFlagNotes] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const isOwnReport = Boolean(currentUserId && report.reporter_id === currentUserId);
  const isTerminalStatus =
    report.status === 'Resolved' ||
    report.status === 'False Report' ||
    report.status === 'Expired';

  const handleConfirmClick = async (type: ConfirmationType, notes?: string) => {
    setLocalError(null);
    setSubmittingType(type);
    try {
      await onConfirm(report.id, type, notes);
      if (type === 'incorrect_or_duplicate') {
        setShowFlagForm(false);
        setFlagNotes('');
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to record confirmation.'
      );
    } finally {
      setSubmittingType(null);
    }
  };

  const formattedTime = new Date(report.reported_at).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const userConfirmation = report.confirmations.user_confirmation;

  return (
    <article className="flex min-w-0 flex-col justify-between rounded-lg border border-[#262626] bg-[#0A0A0A] p-4 sm:p-5 transition-colors hover:border-[#FFFFFF]">
      <div className="min-w-0">
        {/* Top Row: Species + Badges */}
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-[#FFFFFF]">
                {report.animal_type}
              </h3>
              <span className="rounded border border-[#262626] bg-[#111111] px-2 py-0.5 text-xs font-medium text-[#FFFFFF]">
                Count: {report.animal_count}
              </span>
            </div>
            <p className="mt-0.5 break-words text-xs text-[#A3A3A3]">
              Reported by {report.reporter_name}
              {isOwnReport ? ' (You)' : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <RiskBadge riskLevel={report.risk_level} />
            <ReportStatusBadge status={report.status} />
          </div>
        </div>

        {/* Metadata */}
        <div className="mb-3 grid grid-cols-1 gap-1.5 text-xs text-[#A3A3A3] sm:grid-cols-2">
          <div className="flex items-center gap-1.5 text-[#FFFFFF]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A3A3A3]" />
            <span className="truncate">
              {report.location_name || report.village || 'Reported Sighting Area'}
              {report.village && report.location_name && report.village !== report.location_name
                ? `, ${report.village}`
                : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>{formattedTime}</span>
          </div>
          {report.distance_km !== null && (
            <div className="flex items-center gap-1.5 font-medium text-[#FFFFFF]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#A3A3A3]" />
              <span>{report.distance_km.toFixed(1)} km from your nearest farm</span>
            </div>
          )}
          {report.movement_direction && (
            <div className="flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>Observed direction: {report.movement_direction}</span>
            </div>
          )}
        </div>

        {/* Description */}
        {report.description && (
          <p className="mb-3 line-clamp-2 break-words rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]">
            {report.description}
          </p>
        )}

        {/* Unverified caution */}
        {report.status === 'Unverified' && (
          <p className="mb-3 flex items-center gap-1.5 text-[11px] text-[#D97706]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Unverified sighting — reported location, not a continuous tracker.
            </span>
          </p>
        )}

        {/* Confirmation tallies */}
        <div className="mb-4 flex flex-wrap items-center gap-3 border-y border-[#262626] py-2 text-xs text-[#A3A3A3]">
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5 text-[#FFFFFF]" />
            <strong className="text-[#FFFFFF]">{report.confirmations.still_present}</strong>{' '}
            Still present
          </span>
          <span className="inline-flex items-center gap-1">
            <EyeOff className="h-3.5 w-3.5 text-[#FFFFFF]" />
            <strong className="text-[#FFFFFF]">{report.confirmations.no_longer_seen}</strong>{' '}
            No longer seen
          </span>
          {report.confirmations.incorrect_or_duplicate > 0 && (
            <span className="inline-flex items-center gap-1 text-[#DC2626]">
              <Flag className="h-3.5 w-3.5" />
              <strong>{report.confirmations.incorrect_or_duplicate}</strong> Flagged
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-2.5">
        {localError && (
          <p className="rounded border border-[#DC2626] bg-[#0A0A0A] px-2.5 py-1.5 text-xs text-[#DC2626]">
            {localError}
          </p>
        )}

        {!isTerminalStatus && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              disabled={submittingType !== null}
              onClick={() => handleConfirmClick('still_present')}
              className={`inline-flex min-h-[42px] sm:min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                userConfirmation === 'still_present'
                  ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000]'
                  : 'border-[#262626] bg-[#111111] text-[#FFFFFF] hover:border-[#FFFFFF]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {submittingType === 'still_present'
                ? 'Saving...'
                : 'Animal Still Present'}
            </button>

            <button
              type="button"
              disabled={submittingType !== null}
              onClick={() => handleConfirmClick('no_longer_seen')}
              className={`inline-flex min-h-[42px] sm:min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                userConfirmation === 'no_longer_seen'
                  ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000]'
                  : 'border-[#262626] bg-[#111111] text-[#FFFFFF] hover:border-[#FFFFFF]'
              }`}
            >
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
              {submittingType === 'no_longer_seen'
                ? 'Saving...'
                : 'Animal No Longer Seen'}
            </button>
          </div>
        )}

        {showFlagForm && (
          <div className="rounded-md border border-[#262626] bg-[#111111] p-3">
            <label
              htmlFor={`flag-notes-${report.id}`}
              className="mb-1 block text-xs font-medium text-[#FFFFFF]"
            >
              Reason for flagging (duplicate or incorrect sighting)
            </label>
            <input
              id={`flag-notes-${report.id}`}
              type="text"
              value={flagNotes}
              onChange={(e) => setFlagNotes(e.target.value)}
              placeholder="Optional details (e.g., duplicate of earlier report)..."
              className="mb-2 w-full rounded border border-[#262626] bg-[#0A0A0A] px-2.5 py-1.5 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:border-[#FFFFFF] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFlagForm(false)}
                className="rounded border border-[#262626] bg-[#0A0A0A] px-2.5 py-1 text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingType !== null}
                onClick={() =>
                  handleConfirmClick(
                    'incorrect_or_duplicate',
                    flagNotes.trim() || undefined
                  )
                }
                className="rounded bg-[#DC2626] px-2.5 py-1 text-xs font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-50"
              >
                {submittingType === 'incorrect_or_duplicate'
                  ? 'Submitting...'
                  : 'Submit Flag'}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {!isTerminalStatus && (
              <button
                type="button"
                onClick={() => setShowFlagForm((prev) => !prev)}
                className={`inline-flex min-h-[36px] items-center gap-1 text-xs font-medium transition-colors ${
                  userConfirmation === 'incorrect_or_duplicate'
                    ? 'text-[#DC2626]'
                    : 'text-[#A3A3A3] hover:text-[#DC2626]'
                }`}
              >
                <Flag className="h-3.5 w-3.5 shrink-0" />
                {userConfirmation === 'incorrect_or_duplicate'
                  ? 'Flagged as Incorrect/Duplicate'
                  : 'Flag Duplicate / Incorrect'}
              </button>
            )}
            {userConfirmation && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#A3A3A3]">
                <UserCheck className="h-3 w-3 shrink-0" />
                Your feedback recorded
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenOnMap && (
              <button
                type="button"
                onClick={() => onOpenOnMap(report)}
                className="min-h-[36px] flex-1 sm:flex-initial rounded border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF]"
              >
                View Map
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectReport(report.id)}
              className="min-h-[36px] flex-1 sm:flex-initial rounded bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5]"
            >
              Details &amp; Safety
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
