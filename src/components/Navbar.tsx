'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Check,
  CheckCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { BrandLogo } from './Graphics';

interface NavUser {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'REVIEWER';
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  readAt: string | null;
  createdAt: string;
}

export function Navbar({ initialUser }: { initialUser: NavUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<NavUser | null>(initialUser);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const bellRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await fetch('/api/notifications?limit=8', {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications ?? []);
        setUnreadCount(data.unreadCount ?? 0);
      }
    } catch {
      // Non-blocking poll error
    }
  }, [user]);

  // Sync user on navigation (e.g. after sign-in / sign-out)
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => {
        if (active) setUser(d.user ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  // Fetch notifications on mount, navigation, and lightweight 20s polling
  useEffect(() => {
    fetchNotifications();
    if (!user) return;
    const interval = setInterval(fetchNotifications, 20_000);
    return () => clearInterval(interval);
  }, [user, pathname, fetchNotifications]);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setBellOpen(false);
        setMobileOpen(false);
      }
    }
    function handleClick(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClick);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClick);
    };
  }, []);

  async function markAsRead(id: string) {
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.unreadCount ?? 0);
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === id ? { ...n, readAt: new Date().toISOString() } : n
          )
        );
      }
    } catch {
      // ignore
    }
  }

  async function markAllAsRead() {
    try {
      const res = await fetch('/api/notifications/read-all', { method: 'POST' });
      if (res.ok) {
        setUnreadCount(0);
        const now = new Date().toISOString();
        setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? now })));
      }
    } catch {
      // ignore
    }
  }

  async function handleSignOut() {
    await fetch('/api/auth/signout', { method: 'POST' });
    setUser(null);
    setUnreadCount(0);
    setNotifications([]);
    router.push('/');
    router.refresh();
  }

  const navLinks = [
    { href: '/browse', label: 'Browse', Icon: Search },
    { href: '/report/new', label: 'Report Item', Icon: PlusCircle },
    ...(user
      ? [
          { href: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
          ...(user.role === 'REVIEWER'
            ? [{ href: '/review', label: 'Reviewer Queue', Icon: ShieldCheck }]
            : []),
          { href: '/settings', label: 'Settings', Icon: Settings },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 text-slate-900 hover:opacity-90 shrink-0"
        >
          <BrandLogo className="w-8 h-8" />
          <span className="font-bold text-base tracking-tight hidden sm:inline">
            Lost &amp; Found Detective
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
          {navLinks.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden={true} />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {user ? (
            <>
              {/* Live Notification Bell Dropdown */}
              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => {
                    const next = !bellOpen;
                    setBellOpen(next);
                    if (next) fetchNotifications();
                  }}
                  aria-expanded={bellOpen}
                  aria-controls="notification-dropdown"
                  aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
                  className="relative p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <Bell className="w-5 h-5" aria-hidden={true} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div
                    id="notification-dropdown"
                    role="dialog"
                    aria-label="Recent notifications"
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden z-50"
                  >
                    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
                      <span className="text-sm font-bold text-slate-900">
                        Notifications ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllAsRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900"
                        >
                          <CheckCheck className="w-3.5 h-3.5" aria-hidden={true} />
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-sm text-slate-500">
                          You&apos;re all caught up — no notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => {
                          const isUnread = !n.readAt;
                          return (
                            <div
                              key={n.id}
                              className={`p-3.5 flex items-start gap-2.5 ${
                                isUnread ? 'bg-blue-50/50' : 'bg-white'
                              }`}
                            >
                              <div className="flex-1 min-w-0">
                                <Link
                                  href={n.linkUrl || '/notifications'}
                                  onClick={() => {
                                    if (isUnread) markAsRead(n.id);
                                    setBellOpen(false);
                                  }}
                                  className="block group"
                                >
                                  <p className="text-xs font-bold text-slate-900 group-hover:text-blue-800">
                                    {n.title}
                                  </p>
                                  <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                                    {n.message}
                                  </p>
                                  <time className="text-[11px] text-slate-400 mt-1 block">
                                    {new Date(n.createdAt).toLocaleString()}
                                  </time>
                                </Link>
                              </div>
                              {isUnread && (
                                <button
                                  type="button"
                                  onClick={() => markAsRead(n.id)}
                                  title="Mark as read"
                                  aria-label="Mark notification as read"
                                  className="p-1 rounded text-blue-700 hover:bg-blue-100 shrink-0"
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden={true} />
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 text-center">
                      <Link
                        href="/notifications"
                        onClick={() => setBellOpen(false)}
                        className="text-xs font-semibold text-blue-700 hover:text-blue-900"
                      >
                        View all notifications
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/profile"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <User className="w-3.5 h-3.5 text-blue-700" aria-hidden={true} />
                <span className="max-w-[120px] truncate">{user.name}</span>
                {user.role === 'REVIEWER' && (
                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[10px] font-bold">
                    Reviewer
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" aria-hidden={true} />
                <span className="hidden lg:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/signin"
                className="px-3 py-1.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Sign In
              </Link>
              <Link
                href="/auth/signup"
                className="px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-blue-700 text-white hover:bg-blue-800 transition-colors"
              >
                Create Account
              </Link>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden={true} />
            ) : (
              <Menu className="w-5 h-5" aria-hidden={true} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1"
        >
          {navLinks.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-100"
            >
              <Icon className="w-4 h-4" aria-hidden={true} />
              {label}
            </Link>
          ))}
          {user && (
            <>
              <Link
                href="/notifications"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-100"
              >
                <Bell className="w-4 h-4" aria-hidden={true} />
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
              </Link>
              <Link
                href="/profile"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-100"
              >
                <User className="w-4 h-4" aria-hidden={true} />
                Profile ({user.name})
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
