'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bell,
  LogOut,
  Menu,
  PlusCircle,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { Badge, Button } from '@/components/ui';

export interface NavbarProps {
  onMenuClick?: () => void;
  showMenuButton?: boolean;
}

export function Navbar({ onMenuClick, showMenuButton = false }: NavbarProps) {
  const { user, unreadCount, logout } = useAuth();
  const [loggingOut, setLoggingOut] = React.useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#000000] border-b border-[#262626] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {showMenuButton && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-md text-[#FFFFFF] hover:bg-[#111111] cursor-pointer shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <Link
          href={user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/'}
          className="flex items-center gap-2 text-[#FFFFFF] font-semibold tracking-tight min-w-0"
        >
          <span className="h-7 w-7 rounded-md bg-[#FFFFFF] text-[#000000] flex items-center justify-center shrink-0">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base truncate">WildGuard</span>
        </Link>
        {user && (
          <Badge variant={user.role === 'admin' ? 'solid' : 'outline'} className="hidden sm:inline-flex shrink-0">
            {user.role === 'admin' ? 'Administrator' : 'Farmer'}
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {user ? (
          <>
            <Link href="/report" className="hidden sm:inline-flex">
              <Button variant="primary" size="sm">
                <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Report Sighting
              </Button>
            </Link>

            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-md text-[#FFFFFF] hover:bg-[#111111] border border-transparent hover:border-[#262626] transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 sm:-top-0.5 sm:-right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-[#FFFFFF] text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>

            <Link
              href="/profile"
              className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-[#262626] bg-[#111111] hover:bg-[#1A1A1A] text-xs font-medium text-[#FFFFFF] max-w-[180px] min-w-0"
            >
              <UserIcon className="h-3.5 w-3.5 text-[#A3A3A3] shrink-0" />
              <span className="truncate">{user.full_name}</span>
            </Link>

            <Button
              variant="outline"
              size="sm"
              loading={loggingOut}
              onClick={handleLogout}
              aria-label="Log out"
              className="min-h-[40px] sm:min-h-[32px]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </>
        ) : (
          <>
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Login
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="primary" size="sm">
                Get Started
              </Button>
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
