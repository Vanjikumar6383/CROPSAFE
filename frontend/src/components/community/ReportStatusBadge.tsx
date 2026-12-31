'use client';

import React from 'react';
import type { ReportStatus, RiskLevel } from '@/types';

interface RiskBadgeProps {
  riskLevel: RiskLevel | null | undefined;
  showLabel?: boolean;
}

export function RiskBadge({ riskLevel, showLabel = true }: RiskBadgeProps) {
  if (!riskLevel) return null;

  const styles: Record<RiskLevel, string> = {
    HIGH: 'border-[#DC2626] bg-[#DC2626] text-[#FFFFFF]',
    MEDIUM: 'border-[#D97706] bg-[#D97706] text-[#FFFFFF]',
    LOW: 'border-[#262626] bg-[#111111] text-[#FFFFFF]',
  };

  const labels: Record<RiskLevel, string> = {
    HIGH: 'HIGH RISK',
    MEDIUM: 'MEDIUM RISK',
    LOW: 'LOW / WATCH',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${styles[riskLevel]}`}
    >
      {showLabel ? labels[riskLevel] : riskLevel}
    </span>
  );
}

interface ReportStatusBadgeProps {
  status: ReportStatus;
}

export function ReportStatusBadge({ status }: ReportStatusBadgeProps) {
  const styles: Record<ReportStatus, string> = {
    Unverified: 'border-[#D97706] bg-[#0A0A0A] text-[#D97706]',
    'Community Confirmed': 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000]',
    Resolved: 'border-[#262626] bg-[#111111] text-[#FFFFFF]',
    'False Report': 'border-[#DC2626] bg-[#0A0A0A] text-[#DC2626]',
    Expired: 'border-[#262626] bg-[#0A0A0A] text-[#A3A3A3]',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}
