'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Hash,
  Mail,
  Phone,
  Save,
} from 'lucide-react';

interface ProfileContactCardProps {
  userId: string;
  name: string;
  email: string;
  initialPhoneNumber: string | null;
}

export function ProfileContactCard({
  userId,
  name,
  email,
  initialPhoneNumber,
}: ProfileContactCardProps) {
  const [phoneNumber, setPhoneNumber] = useState(initialPhoneNumber ?? '');
  const [savedPhone, setSavedPhone] = useState(initialPhoneNumber ?? '');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSavePhone(e: React.FormEvent) {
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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not update phone number.');
      } else {
        const updatedPhone = data.user?.phoneNumber ?? '';
        setPhoneNumber(updatedPhone);
        setSavedPhone(updatedPhone);
        setStatusMsg(
          updatedPhone
            ? 'Phone number saved for verified recovery contact.'
            : 'Phone number cleared.'
        );
      }
    } catch {
      setErrorMsg('Network error while saving phone number.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label="User ID and recovery contact details"
      className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 text-slate-900"
    >
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          User ID &amp; Recovery Contact Options
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Keep your User ID, email, and phone number up to date so verified handover
          participants can reach you via email or phone after reviewer approval.
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden={true} />
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* User ID */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5 text-blue-700" aria-hidden={true} />
            User ID
          </span>
          <div className="flex items-center justify-between gap-2">
            <code className="text-xs sm:text-sm font-mono font-semibold text-slate-900 break-all">
              {userId}
            </code>
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0"
              aria-label="Copy User ID"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden={true} />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden={true} />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>

        {/* Direct Email Contact */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-blue-700" aria-hidden={true} />
            Contact Email
          </span>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900 truncate">
              {email}
            </span>
            <a
              href={`mailto:${email}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-900 hover:bg-blue-100 shrink-0"
            >
              Email
            </a>
          </div>
        </div>
      </div>

      {/* Phone Number Input + Direct Call Option */}
      <form
        onSubmit={handleSavePhone}
        className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="profile-phone"
            className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Phone className="w-3.5 h-3.5 text-blue-700" aria-hidden={true} />
            Phone Number (Optional — shared only on mutual handover consent)
          </label>
          {savedPhone && (
            <a
              href={`tel:${savedPhone.replace(/[^\d+]/g, '')}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <Phone className="w-3 h-3" aria-hidden={true} />
              Call {savedPhone}
            </a>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="profile-phone"
            type="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="e.g., +1 (555) 234-5678"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 shrink-0"
          >
            <Save className="w-3.5 h-3.5" aria-hidden={true} />
            {saving ? 'Saving...' : 'Save Phone Number'}
          </button>
        </div>
      </form>
    </section>
  );
}
