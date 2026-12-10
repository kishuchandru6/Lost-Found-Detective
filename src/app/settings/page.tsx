'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Cpu,
  MapPin,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import type { IntegrationStatus } from '@/lib/env';

interface UserProfile {
  id: string;
  email: string;
  name: string;
  phoneNumber: string | null;
  role: 'USER' | 'REVIEWER';
  contactPreference: 'IN_APP_ONLY' | 'OPT_IN_AFTER_APPROVAL';
  notifyMatches: boolean;
  notifyClaims: boolean;
  notifyHandover: boolean;
}

interface Preset {
  id: string;
  name: string;
  address: string;
  hours: string;
  notes: string | null;
}

interface AdminHealth {
  totalReports: number;
  totalMatches: number;
  pendingClaims: number;
  failedWorkflowEvents: {
    id: string;
    reportId: string;
    step: string;
    details: string | null;
    createdAt: string;
    reportTitle: string;
  }[];
}

type TabKey = 'account' | 'notifications' | 'integrations' | 'admin';

export default function SettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>('account');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [adminHealth, setAdminHealth] = useState<AdminHealth | null>(null);
  const [loading, setLoading] = useState(true);

  // Account form
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Notification & contact prefs
  const [contactPref, setContactPref] = useState<
    'IN_APP_ONLY' | 'OPT_IN_AFTER_APPROVAL'
  >('IN_APP_ONLY');
  const [notifyMatches, setNotifyMatches] = useState(true);
  const [notifyClaims, setNotifyClaims] = useState(true);
  const [notifyHandover, setNotifyHandover] = useState(true);

  // Admin preset form
  const [presetName, setPresetName] = useState('');
  const [presetAddress, setPresetAddress] = useState('');
  const [presetHours, setPresetHours] = useState('');
  const [presetNotes, setPresetNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [profileRes, statusRes] = await Promise.all([
        fetch('/api/profile', { cache: 'no-store' }),
        fetch('/api/settings/status', { cache: 'no-store' }),
      ]);

      if (profileRes.status === 401) {
        router.push('/auth/signin');
        return;
      }

      const profileData = await profileRes.json();
      const statusData = await statusRes.json();

      const u: UserProfile = profileData.user;
      setUser(u);
      setName(u.name);
      setPhoneNumber(u.phoneNumber ?? '');
      setContactPref(u.contactPreference);
      setNotifyMatches(u.notifyMatches);
      setNotifyClaims(u.notifyClaims);
      setNotifyHandover(u.notifyHandover);

      setIntegrations(statusData.integrations ?? null);
      setPresets(statusData.presets ?? []);
      setAdminHealth(statusData.adminHealth ?? null);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phoneNumber: phoneNumber.trim() || null,
          contactPreference: contactPref,
          notifyMatches,
          notifyClaims,
          notifyHandover,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not update settings.');
      } else {
        setUser(data.user);
        setStatusMsg('Settings saved successfully.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not change password.');
      } else {
        setCurrentPassword('');
        setNewPassword('');
        setStatusMsg('Password updated securely.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function addPreset(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/settings/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: presetName,
          address: presetAddress,
          hours: presetHours,
          notes: presetNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not add handover location.');
      } else {
        setPresetName('');
        setPresetAddress('');
        setPresetHours('');
        setPresetNotes('');
        setStatusMsg('Safe handover location added.');
        loadAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function deletePreset(id: string) {
    const res = await fetch(`/api/settings/presets?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setStatusMsg('Handover preset removed.');
      loadAll();
    }
  }

  async function retryReport(reportId: string) {
    const res = await fetch(`/api/reports/${reportId}/retry`, { method: 'POST' });
    if (res.ok) {
      setStatusMsg('Workflow retry executed safely.');
      loadAll();
    }
  }

  if (loading || !user) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const tabs: { key: TabKey; label: string; Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }> }[] = [
    { key: 'account', label: 'Account & Profile', Icon: User },
    { key: 'notifications', label: 'Notifications & Contact', Icon: Bell },
    { key: 'integrations', label: 'Integrations & Engine Status', Icon: Cpu },
    ...(user.role === 'REVIEWER'
      ? [{ key: 'admin' as TabKey, label: 'Reviewer / Admin Controls', Icon: ShieldCheck }]
      : []),
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-7 h-7 text-blue-700" aria-hidden={true} />
          Settings &amp; System Control Center
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Manage your profile, privacy preferences, live engine status, and safe
          handover locations in one place.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {tabs.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => {
              setActiveTab(key);
              setStatusMsg(null);
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === key
                ? 'bg-blue-700 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden={true} />
            {label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden={true} />
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
          {errorMsg}
        </div>
      )}

      {/* Tab 1: Account & Profile */}
      {activeTab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={saveProfile}
            className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-blue-700 text-white font-bold flex items-center justify-center text-lg">
                {initials}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Profile Information
                </h2>
                <p className="text-xs text-slate-500">
                  {user.email} · Role: <strong>{user.role}</strong>
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="user-id-readonly"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                User ID
              </label>
              <input
                id="user-id-readonly"
                type="text"
                readOnly
                value={user.id}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-mono text-slate-700"
              />
            </div>

            <div>
              <label
                htmlFor="display-name"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                Display Name
              </label>
              <input
                id="display-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="settings-phone"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                Phone Number (Optional)
              </label>
              <input
                id="settings-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="e.g., +1 (555) 234-5678"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
              />
              <p className="text-xs text-slate-500 mt-1">
                Never shown publicly; shared only if both participants opt in during an approved handover.
              </p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>

          <form
            onSubmit={changePassword}
            className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">Change Password</h2>
            <div>
              <label
                htmlFor="curr-pass"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                Current Password
              </label>
              <input
                id="curr-pass"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="new-pass"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                New Password (min 8 chars)
              </label>
              <input
                id="new-pass"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl border border-slate-300 bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              Update Password
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: Notifications & Contact */}
      {activeTab === 'notifications' && (
        <form
          onSubmit={saveProfile}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6"
        >
          <fieldset className="space-y-3">
            <legend className="text-base font-bold text-slate-900">
              Default Contact Relay Preference
            </legend>
            <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="radio"
                name="pref"
                checked={contactPref === 'IN_APP_ONLY'}
                onChange={() => setContactPref('IN_APP_ONLY')}
                className="mt-1"
              />
              <span className="text-xs text-slate-600">
                <strong className="block text-sm text-slate-900">
                  In-App Relay Only
                </strong>
                Keep your email private at all times; coordinate handovers inside the
                app.
              </span>
            </label>
            <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="radio"
                name="pref"
                checked={contactPref === 'OPT_IN_AFTER_APPROVAL'}
                onChange={() => setContactPref('OPT_IN_AFTER_APPROVAL')}
                className="mt-1"
              />
              <span className="text-xs text-slate-600">
                <strong className="block text-sm text-slate-900">
                  Opt-In Contact Sharing After Handover Approval
                </strong>
                Allows explicit mutual contact sharing once a human reviewer approves a
                claim.
              </span>
            </label>
          </fieldset>

          <fieldset className="space-y-3 pt-2 border-t border-slate-100">
            <legend className="text-base font-bold text-slate-900">
              In-App Notification Toggles
            </legend>
            {[
              {
                label: 'Potential Match Alerts',
                desc: 'Notify me when an opposite-type report matches my item.',
                checked: notifyMatches,
                set: setNotifyMatches,
              },
              {
                label: 'Claim & Review Decision Alerts',
                desc: 'Notify me when claims are submitted or reviewed.',
                checked: notifyClaims,
                set: setNotifyClaims,
              },
              {
                label: 'Handover & Recovery Updates',
                desc: 'Notify me about safe handover updates and recovery confirmations.',
                checked: notifyHandover,
                set: setNotifyHandover,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-xs text-slate-600">
                  <strong className="block text-sm text-slate-900">{item.label}</strong>
                  {item.desc}
                </span>
              </label>
            ))}
          </fieldset>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Notification Preferences'}
          </button>
        </form>
      )}

      {/* Tab 3: Integrations & Engine Status (Read-Only Safe View) */}
      {activeTab === 'integrations' && integrations && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { title: 'AI Matching Engine', data: integrations.aiEngine },
            { title: 'Location Service', data: integrations.locationService },
            { title: 'Email Delivery', data: integrations.emailDelivery },
            { title: 'Storage Provider', data: integrations.storageProvider },
          ].map(({ title, data }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">{title}</h2>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    data.active
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      : 'bg-slate-100 text-slate-800 border-slate-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden={true} />
                  {data.label}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {data.explanation}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Reviewer / Admin Controls */}
      {activeTab === 'admin' && user.role === 'REVIEWER' && (
        <div className="space-y-6">
          {adminHealth && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Total Reports</p>
                <p className="text-2xl font-bold text-slate-900">
                  {adminHealth.totalReports}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Persisted Matches</p>
                <p className="text-2xl font-bold text-blue-800">
                  {adminHealth.totalMatches}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Pending Claims</p>
                <p className="text-2xl font-bold text-amber-700">
                  {adminHealth.pendingClaims}
                </p>
              </div>
            </div>
          )}

          {/* Safe Public Handover Location Presets */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-700" aria-hidden={true} />
              Suggested Safe Public Handover Locations
            </h2>

            <ul className="divide-y divide-slate-100">
              {presets.map((p) => (
                <li
                  key={p.id}
                  className="py-3 flex items-start justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-600">
                      {p.address} · {p.hours}
                    </p>
                    {p.notes && (
                      <p className="text-xs text-slate-500 mt-0.5">{p.notes}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => deletePreset(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden={true} />
                  </button>
                </li>
              ))}
            </ul>

            <form
              onSubmit={addPreset}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-100"
            >
              <div>
                <label htmlFor="p-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Location Name
                </label>
                <input
                  id="p-name"
                  required
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="e.g., Student Union Info Desk"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p-addr" className="block text-xs font-semibold text-slate-700 mb-1">
                  Address
                </label>
                <input
                  id="p-addr"
                  required
                  value={presetAddress}
                  onChange={(e) => setPresetAddress(e.target.value)}
                  placeholder="e.g., 120 Campus Way"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p-hours" className="block text-xs font-semibold text-slate-700 mb-1">
                  Hours
                </label>
                <input
                  id="p-hours"
                  required
                  value={presetHours}
                  onChange={(e) => setPresetHours(e.target.value)}
                  placeholder="e.g., Daily 8 AM – 9 PM"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="p-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                  Safety Notes (Optional)
                </label>
                <input
                  id="p-notes"
                  value={presetNotes}
                  onChange={(e) => setPresetNotes(e.target.value)}
                  placeholder="e.g., Staffed lobby with CCTV"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                >
                  <Plus className="w-4 h-4" aria-hidden={true} />
                  Add Safe Handover Location
                </button>
              </div>
            </form>
          </section>

          {/* Failed Workflow Retry Queue */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Workflow Retry Queue
            </h2>
            {!adminHealth?.failedWorkflowEvents.length ? (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                All agentic workflow steps are healthy — zero failed jobs in queue.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {adminHealth.failedWorkflowEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {ev.reportTitle} ({ev.step})
                      </p>
                      <p className="text-xs text-rose-700">{ev.details}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => retryReport(ev.reportId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-900 border border-blue-200 text-xs font-semibold hover:bg-blue-100"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden={true} />
                      Retry
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
