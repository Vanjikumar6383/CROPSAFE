'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  EyeOff,
  Flag,
  MapPin,
  Phone,
  Shield,
  X,
} from 'lucide-react';
import type {
  ConfirmationType,
  ReportConfirmationItem,
  WildlifeReportDetail,
} from '@/types';
import { ReportStatusBadge, RiskBadge } from './ReportStatusBadge';

interface ReportDetailModalProps {
  detail: WildlifeReportDetail | null;
  confirmationsHistory: ReportConfirmationItem[];
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (
    reportId: string,
    confirmationType: ConfirmationType,
    notes?: string
  ) => Promise<void>;
  onOpenMap?: (reportId: string) => void;
}

export function ReportDetailModal({
  detail,
  confirmationsHistory,
  isLoading,
  error,
  onClose,
  onConfirm,
  onOpenMap,
}: ReportDetailModalProps) {
  const [submitting, setSubmitting] = useState<ConfirmationType | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!isLoading && !detail && !error) return null;

  const handleConfirm = async (type: ConfirmationType) => {
    if (!detail) return;
    setActionError(null);
    setSubmitting(type);
    try {
      await onConfirm(detail.id, type);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to submit confirmation.'
      );
    } finally {
      setSubmitting(null);
    }
  };

  const confirmationLabel = (type: ConfirmationType): string => {
    switch (type) {
      case 'still_present':
        return 'Confirmed animal still present';
      case 'no_longer_seen':
        return 'Reported animal no longer seen';
      case 'incorrect_or_duplicate':
        return 'Flagged as incorrect or duplicate';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Wildlife Report Details"
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#262626] bg-[#0A0A0A] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#262626] bg-[#0A0A0A] px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base sm:text-lg font-semibold text-[#FFFFFF]">
              {detail ? `${detail.animal_type} Sighting Report` : 'Report Details'}
            </h2>
            {detail && (
              <p className="truncate text-xs text-[#A3A3A3]">
                Reported by {detail.reporter_name} • Sighting record (not live tracking)
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report details"
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md border border-[#262626] bg-[#111111] p-1.5 text-[#FFFFFF] hover:border-[#FFFFFF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">
          {isLoading && (
            <div className="space-y-3 py-8 text-center text-sm text-[#A3A3A3]">
              <p>Loading sighting details and species safety precautions...</p>
            </div>
          )}

          {error && (
            <div className="rounded-md border border-[#DC2626] bg-[#0A0A0A] p-4 text-sm text-[#DC2626]">
              {error}
            </div>
          )}

          {detail && !isLoading && (
            <>
              {/* Badges & Core Info */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge riskLevel={detail.risk_level} />
                  <ReportStatusBadge status={detail.status} />
                  <span className="rounded border border-[#262626] bg-[#111111] px-2 py-0.5 text-xs font-medium text-[#FFFFFF]">
                    {detail.animal_count}{' '}
                    {detail.animal_count === 1 ? 'animal' : 'animals'}
                  </span>
                </div>
                {onOpenMap && (
                  <button
                    type="button"
                    onClick={() => onOpenMap(detail.id)}
                    className="rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF]"
                  >
                    Open on Wildlife Map
                  </button>
                )}
              </div>

              {/* Location & Times */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#262626] bg-[#111111] p-4 text-xs sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FFFFFF]" />
                  <div>
                    <p className="font-medium text-[#FFFFFF]">Reported Sighting Area</p>
                    <p className="text-[#A3A3A3]">
                      {detail.location_name || detail.village || 'Unnamed area'}
                      {detail.village ? ` (${detail.village})` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#FFFFFF]" />
                  <div>
                    <p className="font-medium text-[#FFFFFF]">Reported &amp; Expiration</p>
                    <p className="text-[#A3A3A3]">
                      Seen: {new Date(detail.reported_at).toLocaleString()}
                    </p>
                    <p className="text-[#A3A3A3]">
                      Expires: {new Date(detail.expires_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                {detail.movement_direction && (
                  <div className="flex items-start gap-2">
                    <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#FFFFFF]" />
                    <div>
                      <p className="font-medium text-[#FFFFFF]">
                        Observed Movement Direction
                      </p>
                      <p className="text-[#A3A3A3]">{detail.movement_direction}</p>
                    </div>
                  </div>
                )}
                {detail.distance_km !== null && (
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFFFFF]" />
                    <div>
                      <p className="font-medium text-[#FFFFFF]">
                        Calculated Proximity Risk
                      </p>
                      <p className="text-[#A3A3A3]">
                        {detail.distance_km.toFixed(1)} km from your nearest registered farm
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {detail.description && (
                <div>
                  <h3 className="mb-1 text-xs font-semibold tracking-wide text-[#A3A3A3] uppercase">
                    Reporter Notes
                  </h3>
                  <p className="rounded-md border border-[#262626] bg-[#111111] p-3 text-sm text-[#FFFFFF]">
                    {detail.description}
                  </p>
                </div>
              )}

              {detail.image_url && (
                <div>
                  <h3 className="mb-1 text-xs font-semibold tracking-wide text-[#A3A3A3] uppercase">
                    Uploaded Sighting Image
                  </h3>
                  <img
                    src={detail.image_url}
                    alt={`${detail.animal_type} sighting`}
                    className="max-h-64 w-full rounded-md border border-[#262626] object-cover"
                  />
                </div>
              )}

              {/* Community Confirmation Controls */}
              {detail.status !== 'Resolved' &&
                detail.status !== 'False Report' &&
                detail.status !== 'Expired' && (
                  <div className="rounded-lg border border-[#262626] bg-[#111111] p-4">
                    <h3 className="mb-2 text-sm font-semibold text-[#FFFFFF]">
                      Community Sighting Verification
                    </h3>
                    <p className="mb-3 text-xs text-[#A3A3A3]">
                      Help nearby farmers stay informed. Original report details remain
                      locked to preserve the reporter&apos;s submission.
                    </p>
                    {actionError && (
                      <p className="mb-2 text-xs text-[#DC2626]">{actionError}</p>
                    )}
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                      <button
                        type="button"
                        disabled={submitting !== null}
                        onClick={() => handleConfirm('still_present')}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        Animal Still Present ({detail.confirmations.still_present})
                      </button>
                      <button
                        type="button"
                        disabled={submitting !== null}
                        onClick={() => handleConfirm('no_longer_seen')}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF] disabled:opacity-50"
                      >
                        <EyeOff className="h-3.5 w-3.5 shrink-0" />
                        Animal No Longer Seen ({detail.confirmations.no_longer_seen})
                      </button>
                      <button
                        type="button"
                        disabled={submitting !== null}
                        onClick={() => handleConfirm('incorrect_or_duplicate')}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[#DC2626] bg-[#0A0A0A] px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#111111] disabled:opacity-50"
                      >
                        <Flag className="h-3.5 w-3.5 shrink-0" />
                        Flag Duplicate / Incorrect (
                        {detail.confirmations.incorrect_or_duplicate})
                      </button>
                    </div>
                  </div>
                )}

              {/* Safety Precautions */}
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <Shield className="h-4 w-4 text-[#FFFFFF]" />
                  <h3 className="text-sm font-semibold text-[#FFFFFF]">
                    Recommended Safety Precautions ({detail.animal_type})
                  </h3>
                </div>
                {detail.safety_precautions.length === 0 ? (
                  <p className="text-xs text-[#A3A3A3]">
                    Never approach wild animals. Follow guidance from local forest
                    officials.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {detail.safety_precautions.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-md border border-[#262626] bg-[#111111] p-3"
                      >
                        <p className="text-xs font-semibold text-[#FFFFFF]">
                          {item.precaution_title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#A3A3A3]">
                          {item.precaution_description}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Emergency Contacts */}
              <div className="rounded-lg border border-[#262626] bg-[#111111] p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Phone className="h-4 w-4 text-[#FFFFFF]" />
                  <h3 className="text-sm font-semibold text-[#FFFFFF]">
                    Emergency Contacts
                  </h3>
                </div>
                {!detail.emergency_contacts.is_configured ||
                detail.emergency_contacts.contacts.length === 0 ? (
                  <p className="text-xs text-[#A3A3A3]">
                    {detail.emergency_contacts.notice ||
                      'Emergency contact numbers have not been configured by the administrator.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {detail.emergency_contacts.contacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="rounded border border-[#262626] bg-[#0A0A0A] p-2.5 text-xs"
                      >
                        <p className="font-semibold text-[#FFFFFF]">{contact.label}</p>
                        <p className="text-[#A3A3A3]">
                          {contact.department} • {contact.region}
                        </p>
                        <a
                          href={`tel:${contact.phone}`}
                          className="mt-1 inline-block font-mono font-semibold text-[#FFFFFF] underline"
                        >
                          {contact.phone}
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Confirmations History */}
              <div>
                <h3 className="mb-2 text-sm font-semibold text-[#FFFFFF]">
                  Community Confirmation Log ({confirmationsHistory.length})
                </h3>
                {confirmationsHistory.length === 0 ? (
                  <p className="text-xs text-[#A3A3A3]">
                    No community confirmations recorded yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#262626] rounded-md border border-[#262626] bg-[#0A0A0A]">
                    {confirmationsHistory.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-medium text-[#FFFFFF]">
                            {item.user_name}
                          </span>{' '}
                          <span className="text-[#A3A3A3]">
                            — {confirmationLabel(item.confirmation_type)}
                          </span>
                          {item.notes && (
                            <p className="mt-0.5 text-[#A3A3A3]">
                              Note: {item.notes}
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] text-[#A3A3A3]">
                          {new Date(item.created_at).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
