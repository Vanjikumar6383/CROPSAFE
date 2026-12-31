'use client';

import React from 'react';
import Link from 'next/link';
import { BarChart3, FileWarning, Settings, Users } from 'lucide-react';

export type AdminSectionKey = 'overview' | 'reports' | 'farmers' | 'settings';

interface AdminNavTabsProps {
  active: AdminSectionKey;
}

const ADMIN_TABS: Array<{
  key: AdminSectionKey;
  label: string;
  href: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Overview & Stats', href: '/admin', Icon: BarChart3 },
  {
    key: 'reports',
    label: 'Report Management',
    href: '/admin/reports',
    Icon: FileWarning,
  },
  {
    key: 'farmers',
    label: 'Farmer Management',
    href: '/admin/farmers',
    Icon: Users,
  },
  {
    key: 'settings',
    label: 'Safety & System Settings',
    href: '/admin/settings',
    Icon: Settings,
  },
];

export function AdminNavTabs({ active }: AdminNavTabsProps) {
  return (
    <nav
      aria-label="Administrator Sections"
      className="flex min-w-0 max-w-full gap-1 overflow-x-auto border-b border-[#262626] pb-px"
    >
      {ADMIN_TABS.map(({ key, label, href, Icon }) => {
        const isActive = active === key;
        return (
          <Link
            key={key}
            href={href}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 sm:px-4 py-2.5 text-xs font-medium transition-colors ${
              isActive
                ? 'border-[#FFFFFF] text-[#FFFFFF]'
                : 'border-transparent text-[#A3A3A3] hover:text-[#FFFFFF]'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
