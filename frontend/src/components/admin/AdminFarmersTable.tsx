'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Search, Shield, UserCheck, UserX } from 'lucide-react';
import type { AdminFarmerUpdateRequest, AdminFarmersListResponse } from '@/types';

type AdminFarmerRow = AdminFarmersListResponse['farmers'][number];

interface AdminFarmersTableProps {
  farmers: AdminFarmerRow[];
  currentAdminId: string;
  isLoading: boolean;
  updatingId: string | null;
  onUpdateFarmer: (
    farmerId: string,
    payload: AdminFarmerUpdateRequest
  ) => Promise<void>;
}

export function AdminFarmersTable({
  farmers,
  currentAdminId,
  isLoading,
  updatingId,
  onUpdateFarmer,
}: AdminFarmersTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'farmer' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'active' | 'inactive' | 'unverified'
  >('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return farmers.filter((f) => {
      if (roleFilter !== 'all' && f.role !== roleFilter) return false;
      if (statusFilter === 'active' && !f.is_active) return false;
      if (statusFilter === 'inactive' && f.is_active) return false;
      if (statusFilter === 'unverified' && f.is_verified) return false;
      if (q) {
        const hay = [
          f.full_name,
          f.email,
          f.phone,
          f.village,
          f.district,
          f.state,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [farmers, searchQuery, roleFilter, statusFilter]);

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#262626] bg-[#0A0A0A] p-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#A3A3A3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, phone, village..."
              className="min-h-[38px] w-full rounded-md border border-[#262626] bg-[#111111] py-1.5 pr-3 pl-8 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:border-[#FFFFFF] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value as 'all' | 'farmer' | 'admin')
            }
            className="min-h-[38px] w-full sm:w-auto rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
          >
            <option value="all">All Roles</option>
            <option value="farmer">Farmers</option>
            <option value="admin">Administrators</option>
          </select>

          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as 'all' | 'active' | 'inactive' | 'unverified'
              )
            }
            className="min-h-[38px] w-full sm:w-auto rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
          >
            <option value="all">All Accounts</option>
            <option value="active">Active Only</option>
            <option value="inactive">Deactivated Only</option>
            <option value="unverified">Unverified Only</option>
          </select>
        </div>

        <span className="text-xs text-[#A3A3A3]">
          Showing {filtered.length} of {farmers.length} users
        </span>
      </div>

      {/* Farmers Table */}
      <div className="overflow-hidden rounded-lg border border-[#262626] bg-[#0A0A0A]">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-[#A3A3A3]">
            Loading registered farmers...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#A3A3A3]">
            No accounts match your search or filter.
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#262626] bg-[#111111] text-[#A3A3A3]">
                  <th className="px-4 py-3 font-medium">Name &amp; Contact</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 text-right font-medium">Farms</th>
                  <th className="px-4 py-3 text-right font-medium">Reports</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Verification</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {filtered.map((farmer) => {
                  const isSelf = farmer.id === currentAdminId;
                  const busy = updatingId === farmer.id;

                  return (
                    <tr key={farmer.id} className="hover:bg-[#111111]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#FFFFFF]">
                          {farmer.full_name}
                          {isSelf ? ' (You)' : ''}
                        </p>
                        <p className="text-[11px] text-[#A3A3A3]">
                          {farmer.email} • {farmer.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[#FFFFFF]">{farmer.village}</p>
                        <p className="text-[11px] text-[#A3A3A3]">
                          {farmer.district}, {farmer.state} ({farmer.pincode})
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#FFFFFF]">
                        {farmer.farm_count}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#FFFFFF]">
                        {farmer.report_count}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium uppercase ${
                            farmer.role === 'admin'
                              ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000]'
                              : 'border-[#262626] bg-[#111111] text-[#FFFFFF]'
                          }`}
                        >
                          {farmer.role === 'admin' && (
                            <Shield className="h-3 w-3" />
                          )}
                          {farmer.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {farmer.is_verified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FFFFFF]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#D97706]">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium ${
                            farmer.is_active
                              ? 'border-[#262626] bg-[#111111] text-[#FFFFFF]'
                              : 'border-[#DC2626] bg-[#0A0A0A] text-[#DC2626]'
                          }`}
                        >
                          {farmer.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onUpdateFarmer(farmer.id, {
                                is_verified: !farmer.is_verified,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#262626] bg-[#111111] px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF] hover:border-[#FFFFFF] disabled:opacity-50"
                          >
                            <UserCheck className="h-3 w-3" />
                            {farmer.is_verified ? 'Unverify' : 'Verify'}
                          </button>

                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  onUpdateFarmer(farmer.id, {
                                    is_active: !farmer.is_active,
                                  })
                                }
                                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium disabled:opacity-50 ${
                                  farmer.is_active
                                    ? 'border-[#DC2626] bg-[#0A0A0A] text-[#DC2626] hover:bg-[#111111]'
                                    : 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000] hover:bg-[#E5E5E5]'
                                }`}
                              >
                                <UserX className="h-3 w-3" />
                                {farmer.is_active ? 'Suspend' : 'Activate'}
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  onUpdateFarmer(farmer.id, {
                                    role:
                                      farmer.role === 'admin' ? 'farmer' : 'admin',
                                  })
                                }
                                className="rounded border border-[#262626] bg-[#111111] px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF] hover:border-[#FFFFFF] disabled:opacity-50"
                              >
                                {farmer.role === 'admin'
                                  ? 'Set Farmer'
                                  : 'Make Admin'}
                              </button>
                            </>
                          )}
                        </div>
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
