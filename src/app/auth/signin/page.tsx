'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, KeyRound, ShieldCheck, User } from 'lucide-react';

const DEMO_ACCOUNTS = [
  {
    label: 'Alice Rivera (User)',
    email: 'alice@demo.local',
    password: 'DemoPass123!',
    note: 'Has lost reports, matches, and an active claim',
  },
  {
    label: 'Bob Chen (User)',
    email: 'bob@demo.local',
    password: 'DemoPass123!',
    note: 'Has found reports and incoming claim alerts',
  },
  {
    label: 'Morgan Hayes (Reviewer)',
    email: 'reviewer@demo.local',
    password: 'ReviewerPass123!',
    note: 'Access to Reviewer Queue & admin presets',
  },
];

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Sign-in failed.');
      } else {
        router.push(data.user?.role === 'REVIEWER' ? '/review' : '/dashboard');
        router.refresh();
      }
    } catch {
      setError('Network error while signing in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sign In</h1>
          <p className="text-sm text-slate-600 mt-1">
            Access your reports, potential matches, claims, and notifications.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-semibold text-slate-800 mb-1"
            >
              Email Address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-slate-800 mb-1"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-700 text-white font-semibold text-sm hover:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link href="/auth/signup" className="font-semibold text-blue-700 hover:underline">
            Create one
          </Link>
        </p>
      </div>

      {/* Local Development Demo Accounts */}
      <section
        aria-label="Local development demo accounts"
        className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-blue-950 font-bold text-sm">
          <KeyRound className="w-4 h-4 text-blue-700" aria-hidden={true} />
          Local Demo Accounts (Development Only)
        </div>
        <p className="text-xs text-slate-600">
          Click any seeded account below to prefill credentials for local testing:
        </p>
        <div className="space-y-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email);
                setPassword(acc.password);
                setError(null);
              }}
              className="w-full text-left rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 hover:border-blue-400 transition-colors flex items-start gap-2.5"
            >
              {acc.email.includes('reviewer') ? (
                <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" aria-hidden={true} />
              ) : (
                <User className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden={true} />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">{acc.label}</p>
                <p className="text-[11px] text-slate-600">
                  {acc.email} · {acc.note}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
