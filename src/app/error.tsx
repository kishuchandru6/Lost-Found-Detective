'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application error:', error);
  }, [error]);

  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
      <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-8 space-y-4">
        <h1 className="text-2xl font-bold text-white">Something went wrong</h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          The server encountered an error while loading this page. If this is a fresh
          deployment, verify that <code className="text-cyan-300">DATABASE_URL</code> and{' '}
          <code className="text-cyan-300">SESSION_SECRET</code> are configured in your
          environment variables.
        </p>
        {error.digest && (
          <p className="text-xs text-slate-400 font-mono">Digest: {error.digest}</p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors"
          >
            Try again
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-lg bg-white/10 text-white text-sm font-semibold hover:bg-white/20 transition-colors"
          >
            Return home
          </Link>
        </div>
      </div>
    </div>
  );
}
