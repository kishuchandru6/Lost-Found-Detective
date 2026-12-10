'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Lock,
  Trash2,
} from 'lucide-react';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ITEM_CATEGORIES,
  MAX_IMAGES_PER_REPORT,
  MAX_IMAGE_SIZE_BYTES,
} from '@/lib/constants';
import { LocationInput } from '@/components/LocationInput';

const STEPS = [
  { id: 1, title: 'Item Details' },
  { id: 2, title: 'When, Where & Photos' },
  { id: 3, title: 'Private Clues & Privacy' },
];

export default function NewReportPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [step, setStep] = useState(1);

  const [type, setType] = useState<'LOST' | 'FOUND'>('LOST');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(ITEM_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [distinguishingMarks, setDistinguishingMarks] = useState('');

  const [eventDate, setEventDate] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [locationText, setLocationText] = useState('');
  const [landmark, setLandmark] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  const [files, setFiles] = useState<{ file: File; previewUrl: string }[]>([]);
  const [privateVerificationDetails, setPrivateVerificationDetails] = useState('');
  const [contactPreference, setContactPreference] = useState<
    'IN_APP_ONLY' | 'OPT_IN_AFTER_APPROVAL'
  >('IN_APP_ONLY');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setAuthenticated(Boolean(d.user));
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const selected = Array.from(e.target.files ?? []);
    if (files.length + selected.length > MAX_IMAGES_PER_REPORT) {
      setError(`Maximum ${MAX_IMAGES_PER_REPORT} photos allowed per report.`);
      return;
    }

    const next: { file: File; previewUrl: string }[] = [];
    for (const file of selected) {
      if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
        setError('Only JPEG, PNG, and WebP images are supported.');
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setError('Each image must be 5 MB or smaller.');
        return;
      }
      next.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    setFiles((prev) => [...prev, ...next]);
    e.target.value = '';
  }

  function removeFile(idx: number) {
    setFiles((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  }

  function validateStep(currentStep: number): boolean {
    setError(null);
    if (currentStep === 1) {
      if (title.trim().length < 3) {
        setError('Please enter an item title (at least 3 characters).');
        return false;
      }
      if (description.trim().length < 10) {
        setError('Please provide a description (at least 10 characters).');
        return false;
      }
    }
    if (currentStep === 2) {
      if (!eventDate) {
        setError('Please select the date and approximate time.');
        return false;
      }
      if (locationText.trim().length < 2) {
        setError('Please enter the location or area where the item was lost/found.');
        return false;
      }
    }
    if (currentStep === 3) {
      if (privateVerificationDetails.trim().length < 6) {
        setError(
          'Please include at least one private verification detail so reviewers can confirm true ownership.'
        );
        return false;
      }
    }
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step < 3) {
      if (validateStep(step)) {
        setStep(step + 1);
      }
      return;
    }
    if (!validateStep(1)) {
      setStep(1);
      return;
    }
    if (!validateStep(2)) {
      setStep(2);
      return;
    }
    if (!validateStep(3)) return;
    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('type', type);
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('description', description.trim());
      if (color.trim()) formData.append('color', color.trim());
      if (brand.trim()) formData.append('brand', brand.trim());
      if (distinguishingMarks.trim()) {
        formData.append('distinguishingMarks', distinguishingMarks.trim());
      }
      formData.append('eventDate', new Date(eventDate).toISOString());
      formData.append('locationText', locationText.trim());
      if (landmark.trim()) formData.append('landmark', landmark.trim());
      if (latitude.trim()) formData.append('latitude', latitude.trim());
      if (longitude.trim()) formData.append('longitude', longitude.trim());
      formData.append(
        'privateVerificationDetails',
        privateVerificationDetails.trim()
      );
      formData.append('contactPreference', contactPreference);

      for (const item of files) {
        formData.append('images', item.file);
      }

      const res = await fetch('/api/reports', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit report.');
        setSubmitting(false);
        return;
      }

      router.push(`/items/${data.report.id}?created=1`);
      router.refresh();
    } catch {
      setError('Network error while submitting report.');
      setSubmitting(false);
    }
  }

  if (authChecked && !authenticated) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 space-y-4">
          <h1 className="text-xl font-bold text-slate-900">
            Sign in to file a Lost or Found report
          </h1>
          <p className="text-sm text-slate-600">
            An account keeps your private verification clues secure and lets us send
            you deduplicated match and recovery alerts.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/auth/signin"
              className="px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
            >
              Sign In (or Demo Account)
            </Link>
            <Link
              href="/auth/signup"
              className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Report a Lost or Found Item
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Once submitted, our detective workflow immediately checks opposite-type active
          reports and notifies potential matches.
        </p>
      </div>

      {/* Stepper */}
      <nav aria-label="Report progress" className="grid grid-cols-3 gap-2">
        {STEPS.map((s) => {
          const active = s.id === step;
          const done = s.id < step;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id < step || validateStep(step)) setStep(s.id);
              }}
              aria-current={active ? 'step' : undefined}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-950'
                  : done
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wide flex items-center gap-1">
                {done && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden={true} />}
                Step {s.id}
              </span>
              <span className="block text-xs sm:text-sm font-semibold mt-0.5">
                {s.title}
              </span>
            </button>
          );
        })}
      </nav>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6"
      >
        {step === 1 && (
          <div className="space-y-5">
            <fieldset>
              <legend className="text-sm font-semibold text-slate-900 mb-2">
                What are you reporting? <span className="text-rose-600">*</span>
              </legend>
              <div className="grid grid-cols-2 gap-3">
                {(['LOST', 'FOUND'] as const).map((option) => (
                  <label
                    key={option}
                    className={`cursor-pointer rounded-xl border-2 p-4 flex flex-col gap-1 transition-colors ${
                      type === option
                        ? option === 'LOST'
                          ? 'border-amber-500 bg-amber-50'
                          : 'border-emerald-600 bg-emerald-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="type"
                      value={option}
                      checked={type === option}
                      onChange={() => setType(option)}
                      className="sr-only"
                    />
                    <span className="text-sm font-bold text-slate-900">
                      {option === 'LOST' ? 'I Lost an Item' : 'I Found an Item'}
                    </span>
                    <span className="text-xs text-slate-600">
                      {option === 'LOST'
                        ? 'Search for matching found reports automatically'
                        : 'Help reunite this item with its verified owner'}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="title"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Item Name / Title <span className="text-rose-600">*</span>
                </label>
                <input
                  id="title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Navy Sony Wireless Headphones"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <div>
                <label
                  htmlFor="category"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Category <span className="text-rose-600">*</span>
                </label>
                <select
                  id="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white text-slate-900"
                >
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="description"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                Public Description <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="description"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe visible characteristics safe to share publicly (avoid personal ID numbers or secret clues here)."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="color"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Color (Optional)
                </label>
                <input
                  id="color"
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="e.g., Midnight Navy"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label
                  htmlFor="brand"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Brand / Model (Optional)
                </label>
                <input
                  id="brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g., Sony, Apple, Herschel"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="distinguishingMarks"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                Publicly Visible Distinguishing Marks (Optional)
              </label>
              <input
                id="distinguishingMarks"
                type="text"
                value={distinguishingMarks}
                onChange={(e) => setDistinguishingMarks(e.target.value)}
                placeholder="e.g., Small scuff on left hinge, enamel pin on front pocket"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <label
                htmlFor="eventDate"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                Approximate Date &amp; Time {type === 'LOST' ? 'Lost' : 'Found'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <input
                id="eventDate"
                type="datetime-local"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>

            <LocationInput
              locationText={locationText}
              landmark={landmark}
              latitude={latitude}
              longitude={longitude}
              onChange={(next) => {
                if (next.locationText !== undefined) setLocationText(next.locationText);
                if (next.landmark !== undefined) setLandmark(next.landmark);
                if (next.latitude !== undefined) setLatitude(next.latitude);
                if (next.longitude !== undefined) setLongitude(next.longitude);
              }}
            />

            {/* Optional Photos */}
            <div className="space-y-2.5 pt-2">
              <label
                htmlFor="photo-upload"
                className="block text-sm font-semibold text-slate-900"
              >
                Item Photos (Optional — up to {MAX_IMAGES_PER_REPORT}, JPEG/PNG/WebP, max 5 MB each)
              </label>
              <label
                htmlFor="photo-upload"
                className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
              >
                <ImagePlus className="w-7 h-7 text-blue-700 mb-2" aria-hidden={true} />
                <span className="text-sm font-semibold text-slate-800">
                  Choose photos to upload
                </span>
                <span className="text-xs text-slate-500 mt-0.5">
                  Missing photos never penalize your match score.
                </span>
                <input
                  id="photo-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleFileSelect}
                  className="sr-only"
                />
              </label>

              {files.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {files.map((item, idx) => (
                    <div
                      key={item.previewUrl}
                      className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square"
                    >
                      <img
                        src={item.previewUrl}
                        alt={`Selected item preview ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        aria-label={`Remove photo ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/80 text-white hover:bg-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden={true} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 flex items-start gap-3">
              <Lock className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" aria-hidden={true} />
              <div className="text-xs text-indigo-950 space-y-1">
                <p className="font-bold">Zero-Leak Privacy Protection</p>
                <p>
                  Private verification details are strictly excluded from public
                  listings, public APIs, and notifications. They are only used to
                  generate verification questions and assist authorized human reviewers.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="privateVerificationDetails"
                className="block text-sm font-semibold text-slate-900 mb-1"
              >
                Private Verification Details <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="privateVerificationDetails"
                rows={4}
                required
                value={privateVerificationDetails}
                onChange={(e) => setPrivateVerificationDetails(e.target.value)}
                placeholder="e.g., Lock-screen photo shows a golden retriever; inside zippered pocket is an orange braided USB-C cable; last 4 digits of serial: 4821."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-slate-900">
                Contact Privacy Preference
              </legend>
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="contactPreference"
                  value="IN_APP_ONLY"
                  checked={contactPreference === 'IN_APP_ONLY'}
                  onChange={() => setContactPreference('IN_APP_ONLY')}
                  className="mt-1"
                />
                <span className="text-xs text-slate-700">
                  <strong className="block text-sm text-slate-900">
                    In-App Relay Only (Recommended)
                  </strong>
                  Coordinate safe public handovers inside the platform without sharing
                  your personal email.
                </span>
              </label>
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="contactPreference"
                  value="OPT_IN_AFTER_APPROVAL"
                  checked={contactPreference === 'OPT_IN_AFTER_APPROVAL'}
                  onChange={() => setContactPreference('OPT_IN_AFTER_APPROVAL')}
                  className="mt-1"
                />
                <span className="text-xs text-slate-700">
                  <strong className="block text-sm text-slate-900">
                    Allow Opt-In Contact Sharing After Reviewer Approval
                  </strong>
                  Still hidden publicly; only unlocks if both participants consent
                  inside the approved handover workspace.
                </span>
              </label>
            </fieldset>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden={true} />
              Back
            </button>
          ) : (
            <Link
              href="/browse"
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel
            </Link>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (validateStep(step)) setStep(step + 1);
              }}
              className="inline-flex items-center gap-1 px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
            >
              Continue
              <ChevronRight className="w-4 h-4" aria-hidden={true} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'Analyzing & Submitting...' : 'Submit Report & Run Matching'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
