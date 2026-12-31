'use client';

import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import {
  ANIMAL_TYPES,
  REPORT_STATUSES,
  type AnimalType,
  type ReportStatus,
  type ReportsListQuery,
  type RiskLevel,
} from '@/types';

interface CommunityFiltersProps {
  filters: ReportsListQuery;
  onChange: (next: ReportsListQuery) => void;
  onReset: () => void;
  totalCount?: number;
}

export function CommunityFilters({
  filters,
  onChange,
  onReset,
  totalCount,
}: CommunityFiltersProps) {
  const hasActiveFilters = Boolean(
    filters.animal_type ||
      filters.village ||
      filters.date_from ||
      filters.date_to ||
      filters.risk_level ||
      filters.status
  );

  return (
    <div className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#FFFFFF]" />
          <h2 className="text-sm font-semibold text-[#FFFFFF]">
            Filter Wildlife Reports
          </h2>
          {typeof totalCount === 'number' && (
            <span className="rounded border border-[#262626] bg-[#111111] px-2 py-0.5 text-xs font-medium text-[#A3A3A3]">
              {totalCount} {totalCount === 1 ? 'report' : 'reports'}
            </span>
          )}
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded border border-[#262626] bg-[#111111] px-2.5 py-1 text-xs font-medium text-[#FFFFFF] transition-colors hover:border-[#FFFFFF]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {/* Species */}
        <div>
          <label
            htmlFor="filter-species"
            className="mb-1 block text-xs font-medium text-[#A3A3A3]"
          >
            Animal Species
          </label>
          <select
            id="filter-species"
            value={filters.animal_type ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                animal_type: (e.target.value || undefined) as AnimalType | undefined,
                offset: 0,
              })
            }
            className="min-h-[40px] w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-sm text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
          >
            <option value="">All Species</option>
            {ANIMAL_TYPES.map((species) => (
              <option key={species} value={species}>
                {species}
              </option>
            ))}
          </select>
        </div>

        {/* Village */}
        <div>
          <label
            htmlFor="filter-village"
            className="mb-1 block text-xs font-medium text-[#A3A3A3]"
          >
            Village / Area
          </label>
          <div className="relative w-full">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#A3A3A3]" />
            <input
              id="filter-village"
              type="text"
              placeholder="Search village..."
              value={filters.village ?? ''}
              onChange={(e) =>
                onChange({
                  ...filters,
                  village: e.target.value || undefined,
                  offset: 0,
                })
              }
              className="min-h-[40px] w-full rounded-md border border-[#262626] bg-[#111111] py-2 pr-3 pl-8 text-sm text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:border-[#FFFFFF] focus:outline-none"
            />
          </div>
        </div>

        {/* Risk Level */}
        <div>
          <label
            htmlFor="filter-risk"
            className="mb-1 block text-xs font-medium text-[#A3A3A3]"
          >
            Risk Level
          </label>
          <select
            id="filter-risk"
            value={filters.risk_level ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                risk_level: (e.target.value || undefined) as RiskLevel | undefined,
                offset: 0,
              })
            }
            className="min-h-[40px] w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-sm text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
          >
            <option value="">All Risk Levels</option>
            <option value="HIGH">High Risk</option>
            <option value="MEDIUM">Medium Risk</option>
            <option value="LOW">Low / Watch</option>
          </select>
        </div>

        {/* Status */}
        <div>
          <label
            htmlFor="filter-status"
            className="mb-1 block text-xs font-medium text-[#A3A3A3]"
          >
            Report Status
          </label>
          <select
            id="filter-status"
            value={filters.status ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                status: (e.target.value || undefined) as ReportStatus | undefined,
                offset: 0,
              })
            }
            className="min-h-[40px] w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-sm text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
          >
            <option value="">All Statuses</option>
            {REPORT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        {/* Date From */}
        <div>
          <label
            htmlFor="filter-date-from"
            className="mb-1 block text-xs font-medium text-[#A3A3A3]"
          >
            From Date
          </label>
          <input
            id="filter-date-from"
            type="date"
            value={filters.date_from ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                date_from: e.target.value || undefined,
                offset: 0,
              })
            }
            className="min-h-[40px] w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-sm text-[#FFFFFF] [color-scheme:dark] focus:border-[#FFFFFF] focus:outline-none"
          />
        </div>

        {/* Date To */}
        <div>
          <label
            htmlFor="filter-date-to"
            className="mb-1 block text-xs font-medium text-[#A3A3A3]"
          >
            To Date
          </label>
          <input
            id="filter-date-to"
            type="date"
            value={filters.date_to ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                date_to: e.target.value || undefined,
                offset: 0,
              })
            }
            className="min-h-[40px] w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-sm text-[#FFFFFF] [color-scheme:dark] focus:border-[#FFFFFF] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
