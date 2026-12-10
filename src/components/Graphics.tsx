import React from 'react';

export function BrandLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#1E3A8A" />
      <circle cx="18" cy="18" r="9" stroke="#93C5FD" strokeWidth="2.5" fill="#172554" />
      <path
        d="M18 13C15.79 13 14 14.79 14 17C14 19.75 18 23.5 18 23.5C18 23.5 22 19.75 22 17C22 14.79 20.21 13 18 13Z"
        fill="#F59E0B"
      />
      <circle cx="18" cy="17" r="1.6" fill="#172554" />
      <path
        d="M25 25L31 31"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HeroDetectiveIllustration({
  className = 'w-full max-w-lg',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 520 380"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Illustration of Lost and Found Detective matching lost and found items with a magnifying glass, location pin, and verified recovery shield"
    >
      {/* Background Card & Subtle Grid */}
      <rect x="16" y="16" width="488" height="348" rx="24" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="2" />
      <circle cx="260" cy="190" r="126" stroke="#DBEAFE" strokeWidth="2" strokeDasharray="6 6" />
      <circle cx="260" cy="190" r="84" stroke="#BFDBFE" strokeWidth="2" strokeDasharray="4 6" />

      {/* Left Lost Item Card */}
      <g>
        <rect x="40" y="72" width="148" height="106" rx="14" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />
        <rect x="54" y="88" width="48" height="18" rx="9" fill="#FEF3C7" />
        <text x="78" y="100" textAnchor="middle" fill="#92400E" fontSize="10" fontWeight="700">
          LOST
        </text>
        <rect x="54" y="116" width="108" height="10" rx="5" fill="#1E293B" />
        <rect x="54" y="134" width="84" height="8" rx="4" fill="#94A3B8" />
        <rect x="54" y="150" width="96" height="8" rx="4" fill="#CBD5E1" />
      </g>

      {/* Right Found Item Card */}
      <g>
        <rect x="332" y="202" width="148" height="106" rx="14" fill="#FFFFFF" stroke="#059669" strokeWidth="2" />
        <rect x="346" y="218" width="56" height="18" rx="9" fill="#D1FAE5" />
        <text x="374" y="230" textAnchor="middle" fill="#065F46" fontSize="10" fontWeight="700">
          FOUND
        </text>
        <rect x="346" y="246" width="112" height="10" rx="5" fill="#1E293B" />
        <rect x="346" y="264" width="76" height="8" rx="4" fill="#94A3B8" />
        <rect x="346" y="280" width="98" height="8" rx="4" fill="#CBD5E1" />
      </g>

      {/* Connecting Match Arc */}
      <path
        d="M188 126 C240 126, 260 250, 332 250"
        stroke="#2563EB"
        strokeWidth="3"
        strokeDasharray="6 4"
        fill="none"
      />

      {/* Central Detective Magnifying Glass */}
      <g>
        <circle cx="256" cy="184" r="56" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="5" />
        <circle cx="256" cy="184" r="42" fill="#EFF6FF" />
        {/* Map Pin inside Lens */}
        <path
          d="M256 154 C243.85 154 234 163.85 234 176 C234 191.5 256 212 256 212 C256 212 278 191.5 278 176 C278 163.85 268.15 154 256 154 Z"
          fill="#2563EB"
        />
        <circle cx="256" cy="176" r="8" fill="#FFFFFF" />
        {/* Handle */}
        <path d="M297 225 L328 256" stroke="#1E3A8A" strokeWidth="11" strokeLinecap="round" />
        <path d="M297 225 L328 256" stroke="#3B82F6" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* Top Right Verified Shield Badge */}
      <g>
        <rect x="342" y="54" width="136" height="64" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        <circle cx="372" cy="86" r="16" fill="#ECFDF5" />
        <path
          d="M365 86 L370 91 L380 80"
          stroke="#059669"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="396" y="82" fill="#0F172A" fontSize="11" fontWeight="700">
          Human Verified
        </text>
        <text x="396" y="97" fill="#64748B" fontSize="10">
          Private Q&amp;A Check
        </text>
      </g>

      {/* Bottom Left Score Pill */}
      <g>
        <rect x="44" y="246" width="164" height="58" rx="14" fill="#1E3A8A" />
        <text x="60" y="269" fill="#BFDBFE" fontSize="10" fontWeight="600">
          SIMILARITY INDICATOR
        </text>
        <rect x="60" y="280" width="96" height="8" rx="4" fill="#3B82F6" />
        <rect x="60" y="280" width="82" height="8" rx="4" fill="#34D399" />
        <text x="166" y="288" fill="#FFFFFF" fontSize="12" fontWeight="700">
          89%
        </text>
      </g>
    </svg>
  );
}

export function EmptyStateIllustration({
  variant = 'search',
}: {
  variant?: 'search' | 'matches' | 'notifications' | 'claims';
}) {
  const accent =
    variant === 'matches'
      ? '#2563EB'
      : variant === 'notifications'
        ? '#D97706'
        : variant === 'claims'
          ? '#059669'
          : '#475569';

  return (
    <svg
      viewBox="0 0 160 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-36 h-28 mx-auto"
      aria-hidden="true"
    >
      <rect x="20" y="16" width="120" height="88" rx="16" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" />
      <circle cx="80" cy="56" r="22" fill="#FFFFFF" stroke={accent} strokeWidth="3" />
      {variant === 'notifications' ? (
        <path
          d="M80 44 C74.5 44 70 48.5 70 54 V61 L67 65 H93 L90 61 V54 C90 48.5 85.5 44 80 44 Z"
          fill="#FEF3C7"
          stroke={accent}
          strokeWidth="2"
        />
      ) : variant === 'claims' ? (
        <path
          d="M72 56 L77 61 L89 49"
          stroke={accent}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <circle cx="77" cy="53" r="8" stroke={accent} strokeWidth="2.5" />
          <path d="M83 59 L90 66" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      <rect x="48" y="88" width="64" height="6" rx="3" fill="#CBD5E1" />
    </svg>
  );
}
