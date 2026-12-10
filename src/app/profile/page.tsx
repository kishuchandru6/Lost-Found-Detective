import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Bell, LayoutDashboard, Settings, ShieldCheck, User } from 'lucide-react';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { ProfileContactCard } from '@/components/ProfileContactCard';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/auth/signin');
  }

  const [reportCount, claimCount, unreadCount] = await Promise.all([
    prisma.report.count({ where: { userId: user.id } }),
    prisma.claim.count({ where: { claimantId: user.id } }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-blue-700 text-white text-xl font-bold flex items-center justify-center">
            {initials}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{user.name}</h1>
            <p className="text-sm text-slate-600">{user.email}</p>
            <span className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-900 border border-blue-200">
              {user.role === 'REVIEWER' ? (
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden={true} />
              ) : (
                <User className="w-3.5 h-3.5" aria-hidden={true} />
              )}
              {user.role === 'REVIEWER' ? 'Authorized Reviewer' : 'Community Member'}
            </span>
          </div>
        </div>

        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
        >
          <Settings className="w-4 h-4" aria-hidden={true} />
          Edit Profile &amp; Settings
        </Link>
      </div>

      <ProfileContactCard
        userId={user.id}
        name={user.name}
        email={user.email}
        initialPhoneNumber={user.phoneNumber}
      />

      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <dt className="text-xs font-medium text-slate-500">Your Reports</dt>
          <dd className="text-2xl font-bold text-slate-900 mt-1">{reportCount}</dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <dt className="text-xs font-medium text-slate-500">Submitted Claims</dt>
          <dd className="text-2xl font-bold text-blue-800 mt-1">{claimCount}</dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <dt className="text-xs font-medium text-slate-500">Unread Alerts</dt>
          <dd className="text-2xl font-bold text-amber-700 mt-1">{unreadCount}</dd>
        </div>
      </dl>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/dashboard"
          className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-3 hover:border-blue-300 transition-colors"
        >
          <LayoutDashboard className="w-5 h-5 text-blue-700" aria-hidden={true} />
          <div>
            <p className="text-sm font-bold text-slate-900">Detective Dashboard</p>
            <p className="text-xs text-slate-600">
              View ranked matches, claims, and workflow timelines
            </p>
          </div>
        </Link>

        <Link
          href="/notifications"
          className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-3 hover:border-blue-300 transition-colors"
        >
          <Bell className="w-5 h-5 text-blue-700" aria-hidden={true} />
          <div>
            <p className="text-sm font-bold text-slate-900">Notification Center</p>
            <p className="text-xs text-slate-600">
              Review all match, claim, and recovery alerts
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
