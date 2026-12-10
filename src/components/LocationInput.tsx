'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';

interface LocationInputProps {
  locationText: string;
  landmark: string;
  latitude: string;
  longitude: string;
  onChange: (next: {
    locationText?: string;
    landmark?: string;
    latitude?: string;
    longitude?: string;
  }) => void;
  error?: string;
}

declare global {
  interface Window {
    google?: {
      maps?: {
        places?: {
          Autocomplete: new (
            input: HTMLInputElement,
            opts?: Record<string, unknown>
          ) => {
            addListener: (event: string, cb: () => void) => void;
            getPlace: () => {
              formatted_address?: string;
              name?: string;
              geometry?: {
                location?: { lat: () => number; lng: () => number };
              };
            };
          };
        };
      };
    };
  }
}

export function LocationInput({
  locationText,
  landmark,
  latitude,
  longitude,
  onChange,
  error,
}: LocationInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  const [mapsLoaded, setMapsLoaded] = useState(false);

  useEffect(() => {
    if (!mapsApiKey || !inputRef.current) return;

    function initAutocomplete() {
      if (!window.google?.maps?.places || !inputRef.current) return;
      const ac = new window.google.maps.places.Autocomplete(inputRef.current, {
        fields: ['formatted_address', 'name', 'geometry'],
      });
      ac.addListener('place_changed', () => {
        const place = ac.getPlace();
        const label = place.formatted_address || place.name || '';
        const lat = place.geometry?.location?.lat();
        const lng = place.geometry?.location?.lng();
        onChangeRef.current({
          locationText: label,
          latitude: lat !== undefined ? String(lat.toFixed(5)) : '',
          longitude: lng !== undefined ? String(lng.toFixed(5)) : '',
        });
      });
      setMapsLoaded(true);
    }

    if (window.google?.maps?.places) {
      initAutocomplete();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-lfd-gmaps="true"]'
    );
    if (existing) {
      existing.addEventListener('load', initAutocomplete);
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsApiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.lfdGmaps = 'true';
    script.onload = initAutocomplete;
    document.head.appendChild(script);
  }, [mapsApiKey]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="locationText"
          className="block text-sm font-semibold text-slate-900"
        >
          Location / Area <span className="text-rose-600">*</span>
        </label>
        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-slate-700">
          <MapPin className="w-3 h-3 text-blue-700" aria-hidden={true} />
          {mapsApiKey
            ? mapsLoaded
              ? 'Google Places Autocomplete Active'
              : 'Loading Google Places...'
            : 'Manual Location Mode'}
        </span>
      </div>

      <input
        ref={inputRef}
        id="locationText"
        name="locationText"
        type="text"
        required
        value={locationText}
        onChange={(e) => onChange({ locationText: e.target.value })}
        placeholder="e.g., Central Library 2nd Floor, Main Transit Plaza"
        aria-invalid={Boolean(error)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
      />
      {error && (
        <p role="alert" className="text-xs font-medium text-rose-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-1">
          <label
            htmlFor="landmark"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Nearby Landmark (Optional)
          </label>
          <input
            id="landmark"
            name="landmark"
            type="text"
            value={landmark}
            onChange={(e) => onChange({ landmark: e.target.value })}
            placeholder="e.g., Near North Window Desks"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>
        <div>
          <label
            htmlFor="latitude"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Latitude (Optional)
          </label>
          <input
            id="latitude"
            name="latitude"
            type="text"
            inputMode="decimal"
            value={latitude}
            onChange={(e) => onChange({ latitude: e.target.value })}
            placeholder="e.g., 37.7793"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>
        <div>
          <label
            htmlFor="longitude"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Longitude (Optional)
          </label>
          <input
            id="longitude"
            name="longitude"
            type="text"
            inputMode="decimal"
            value={longitude}
            onChange={(e) => onChange({ longitude: e.target.value })}
            placeholder="e.g., -122.4192"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Exact coordinates are never shown publicly to protect your privacy; they are only used for distance matching.
      </p>
    </div>
  );
}
