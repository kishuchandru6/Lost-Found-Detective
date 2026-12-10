'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Calendar,
  LayoutGrid,
  List,
  MapPin,
  PlusCircle,
  RotateCcw,
  Search,
} from 'lucide-react';
import { ITEM_CATEGORIES, REPORT_STATUSES } from '@/lib/constants';
import { EmptyStateIllustration } from '@/components/Graphics';
import {
  DemoDataBadge,
  ReportStatusBadge,
  ReportTypeBadge,
} from '@/components/StatusBadge';

interface PublicReport {
  id: string;
  type: string;
  title: string;
  category: string;
  description: string;
  color: string | null;
  brand: string | null;
  eventDate: string;
  locationText: string;
  landmark: string | null;
  status: string;
  isDemo: boolean;
  reporterName: string;
  images: { id: string; url: string }[];
}

export default function BrowsePage() {
  const [reports, setReports] = useState<PublicReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');

  const [q, setQ] = useState('');
  const [type, setType] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [location, setLocation] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const hasActiveFilters =
    Boolean(q || location || dateFrom || dateTo) ||
    type !== 'ALL' ||
    category !== 'ALL' ||
    status !== 'ALL';

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (type !== 'ALL') params.set('type', type);
      if (category !== 'ALL') params.set('category', category);
      if (status !== 'ALL') params.set('status', status);
      if (location) params.set('location', location);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);

      const res = await fetch(`/api/reports?${params.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load listings.');
      const data = await res.json();
      setReports(data.reports ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, [q, type, category, status, location, dateFrom, dateTo]);

  useEffect(() => {
    const timer = setTimeout(fetchReports, 180);
    return () => clearTimeout(timer);
  }, [fetchReports]);

  function resetFilters() {
    setQ('');
    setType('ALL');
    setCategory('ALL');
    setStatus('ALL');
    setLocation('');
    setDateFrom('');
    setDateTo('');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Browse Lost &amp; Found Items
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Search public community listings. Private verification details and personal
            contacts are strictly excluded.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="View layout"
            className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('card')}
              aria-pressed={viewMode === 'card'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold ${
                viewMode === 'card'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden={true} />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold ${
                viewMode === 'list'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden={true} />
              List
            </button>
          </div>

          <Link
            href="/report/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
          >
            <PlusCircle className="w-4 h-4" aria-hidden={true} />
            Report Item
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <section
        aria-label="Search and filter reports"
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label htmlFor="search-q" className="block text-xs font-semibold text-slate-700 mb-1">
              Keyword Search
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden={true}
              />
              <input
                id="search-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, brand, color, description..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-type" className="block text-xs font-semibold text-slate-700 mb-1">
              Report Type
            </label>
            <select
              id="filter-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="ALL">All Types</option>
              <option value="LOST">Lost</option>
              <option value="FOUND">Found</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-category" className="block text-xs font-semibold text-slate-700 mb-1">
              Category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="ALL">All Categories</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-status" className="block text-xs font-semibold text-slate-700 mb-1">
              Status
            </label>
            <select
              id="filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="ALL">All Statuses</option>
              {REPORT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label htmlFor="filter-location" className="block text-xs font-semibold text-slate-700 mb-1">
              Location or Landmark
            </label>
            <input
              id="filter-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Central Library, Transit Plaza"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="filter-date-from" className="block text-xs font-semibold text-slate-700 mb-1">
              From Date
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="filter-date-to" className="block text-xs font-semibold text-slate-700 mb-1">
              To Date
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="sm:col-span-1 flex justify-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-100"
                title="Reset all filters"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden={true} />
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* States: Loading / Error / Empty / No-Results / Results */}
      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-52 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-3"
            >
              <div className="h-5 w-32 bg-slate-200 rounded-full" />
              <div className="h-6 w-3/4 bg-slate-200 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
              <div className="h-4 w-2/3 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3"
        >
          <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" aria-hidden={true} />
          <p className="text-sm font-semibold text-rose-900">{error}</p>
          <button
            type="button"
            onClick={fetchReports}
            className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800"
          >
            Try Again
          </button>
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <EmptyStateIllustration variant="search" />
          <h2 className="text-lg font-bold text-slate-900">
            {hasActiveFilters ? 'No matching items found' : 'No reports posted yet'}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {hasActiveFilters
              ? 'Try widening your keyword, date range, or category filters—or file a new report so our detective engine can watch for matches.'
              : 'Be the first to post a lost or found report in the community.'}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )}
            <Link
              href="/report/new"
              className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
            >
              Report an Item
            </Link>
          </div>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {reports.map((item) => (
            <Link
              key={item.id}
              href={`/items/${item.id}`}
              className="group rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between hover:border-blue-300 hover:shadow-md transition-all"
            >
              {item.images[0] && (
                <div className="h-44 bg-slate-100 overflow-hidden">
                  <img
                    src={item.images[0].url}
                    alt={`Photo of ${item.title}`}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                  />
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ReportTypeBadge type={item.type} />
                    <ReportStatusBadge status={item.status} />
                    {item.isDemo && <DemoDataBadge />}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 group-hover:text-blue-800">
                    {item.title}
                  </h2>
                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                  <p className="flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden={true} />
                    {item.locationText}
                  </p>
                  <p className="flex items-center justify-between">
                    <span className="font-medium text-slate-700">{item.category}</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden={true} />
                      {new Date(item.eventDate).toLocaleDateString()}
                    </span>
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
          {reports.map((item) => (
            <Link
              key={item.id}
              href={`/items/${item.id}`}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-blue-50/40 transition-colors"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ReportTypeBadge type={item.type} />
                  <ReportStatusBadge status={item.status} />
                  <span className="text-xs font-medium text-slate-500">
                    {item.category}
                  </span>
                  {item.isDemo && <DemoDataBadge />}
                </div>
                <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
                <p className="text-xs text-slate-600 line-clamp-1">{item.description}</p>
              </div>
              <div className="text-xs text-slate-500 sm:text-right shrink-0 space-y-1">
                <p className="flex items-center sm:justify-end gap-1">
                  <MapPin className="w-3.5 h-3.5" aria-hidden={true} />
                  {item.locationText}
                </p>
                <p>{new Date(item.eventDate).toLocaleDateString()}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
