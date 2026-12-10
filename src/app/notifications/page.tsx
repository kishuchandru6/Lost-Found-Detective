'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Check, CheckCheck, ExternalLink } from 'lucide-react';
import { EmptyStateIllustration } from '@/components/Graphics';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  readAt: string | null;
  createdAt: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const url =
        filter === 'unread'
          ? '/api/notifications?unread=true'
          : '/api/notifications';
      const res = await fetch(url, { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/auth/signin');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications ?? []);
        setUnreadCount(data.unreadCount ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [filter, router]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function markRead(id: string) {
    const res = await fetch(`/api/notifications/${id}/read`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setUnreadCount(data.unreadCount ?? 0);
      if (filter === 'unread') {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      } else {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === id ? { ...n, readAt: new Date().toISOString() } : n
          )
        );
      }
    }
  }

  async function markAllRead() {
    const res = await fetch('/api/notifications/read-all', { method: 'POST' });
    if (res.ok) {
      setUnreadCount(0);
      if (filter === 'unread') {
        setNotifications([]);
      } else {
        const now = new Date().toISOString();
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, readAt: n.readAt ?? now }))
        );
      }
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-6 h-6 text-blue-700" aria-hidden={true} />
            Notification Center
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Deduplicated, privacy-safe alerts for matches, claims, review decisions, and
            handovers.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-900 text-xs font-semibold hover:bg-blue-100"
          >
            <CheckCheck className="w-4 h-4" aria-hidden={true} />
            Mark all as read ({unreadCount})
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div role="tablist" aria-label="Notification filter" className="flex gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'all'}
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
            filter === 'all'
              ? 'bg-blue-700 text-white border-blue-700'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          All
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'unread'}
          onClick={() => setFilter('unread')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
            filter === 'unread'
              ? 'bg-blue-700 text-white border-blue-700'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <EmptyStateIllustration variant="notifications" />
          <h2 className="text-base font-bold text-slate-900">
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </h2>
          <p className="text-sm text-slate-600">
            Alerts appear automatically when new matches, claims, or handover updates
            occur.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {notifications.map((n) => {
            const isUnread = !n.readAt;
            return (
              <li
                key={n.id}
                className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  isUnread
                    ? 'border-blue-200 bg-blue-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    {isUnread && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-700 text-white text-[10px] font-bold uppercase">
                        Unread
                      </span>
                    )}
                    <span className="text-xs font-medium text-slate-500">
                      {n.type.replace(/_/g, ' ')}
                    </span>
                    <time className="text-xs text-slate-400">
                      · {new Date(n.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <h2 className="text-sm font-bold text-slate-900">{n.title}</h2>
                  <p className="text-sm text-slate-700">{n.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.linkUrl && (
                    <Link
                      href={n.linkUrl}
                      onClick={() => {
                        if (isUnread) markRead(n.id);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                    >
                      Open
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden={true} />
                    </Link>
                  )}
                  {isUnread && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden={true} />
                      Mark read
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
