'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  Bell,
  FileWarning,
  LayoutDashboard,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  Settings,
  Shield,
  ShieldAlert,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from './AuthProvider';

export interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const FARMER_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Report Sighting', href: '/report', icon: PlusCircle },
  { label: 'Nearby Alerts', href: '/alerts', icon: AlertTriangle },
  { label: 'Wildlife Map', href: '/map', icon: MapIcon },
  { label: 'Community Reports', href: '/community', icon: Users },
  { label: 'Notifications', href: '/notifications', icon: Bell },
  { label: 'Safety Precautions', href: '/safety', icon: ShieldAlert },
  { label: 'My Farms', href: '/farms', icon: MapPin },
  { label: 'My Profile', href: '/profile', icon: UserIcon },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Admin Overview', href: '/admin', icon: Shield },
  { label: 'Report Management', href: '/admin/reports', icon: FileWarning },
  { label: 'Farmer Management', href: '/admin/farmers', icon: Users },
  { label: 'Safety & Rules', href: '/admin/settings', icon: Settings },
];

export interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, unreadCount } = useAuth();

  // Close mobile drawer automatically on route change
  React.useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Close mobile drawer on Escape
  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const renderLinks = (items: NavItem[]) =>
    items.map((item) => {
      const isActive =
        pathname === item.href ||
        (item.href !== '/admin' &&
          item.href !== '/dashboard' &&
          pathname.startsWith(item.href + '/'));
      const Icon = item.icon;
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onClose}
          className={[
            'flex items-center justify-between gap-2.5 px-3 py-2.5 min-h-[44px] rounded-md text-sm font-medium transition-colors',
            isActive
              ? 'bg-[#FFFFFF] text-[#000000]'
              : 'text-[#FFFFFF] hover:bg-[#111111]',
          ].join(' ')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </span>
          {item.href === '/notifications' && unreadCount > 0 && (
            <span
              className={[
                'text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0',
                isActive
                  ? 'bg-[#000000] text-[#FFFFFF]'
                  : 'bg-[#DC2626] text-[#FFFFFF]',
              ].join(' ')}
            >
              {unreadCount}
            </span>
          )}
        </Link>
      );
    });

  const navContent = (
    <div className="flex flex-col h-full bg-[#0A0A0A] border-r border-[#262626] w-[min(16rem,85vw)] lg:w-64">
      <div className="flex items-center justify-between px-4 h-14 border-b border-[#262626] lg:hidden shrink-0">
        <span className="font-semibold text-sm text-[#FFFFFF]">Navigation</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-md text-[#A3A3A3] hover:text-[#FFFFFF] hover:bg-[#111111] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-6" aria-label="Primary">
        {user?.role === 'admin' && (
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3]">
              Administration
            </p>
            <div className="space-y-1">{renderLinks(ADMIN_NAV)}</div>
          </div>
        )}

        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3]">
            Farmer Platform
          </p>
          <div className="space-y-1">{renderLinks(FARMER_NAV)}</div>
        </div>
      </nav>

      {user && (
        <div className="p-3 border-t border-[#262626] bg-[#111111] shrink-0">
          <p className="text-xs font-medium text-[#FFFFFF] truncate">
            {user.full_name}
          </p>
          <p className="text-[11px] text-[#A3A3A3] truncate">
            {user.village}, {user.district}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#000000]/80"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-50 flex h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
