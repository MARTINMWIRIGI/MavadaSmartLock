import React from 'react';

interface BrandMarkProps {
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md';
}

/**
 * Mavada SmartLock product mark derived directly from the official Mavada Technologies
 * logo geometry (#19AEFD left cyan wing, #0E148B right royal pillar, #03B624 green drop)
 * integrated with a crisp architectural smart-lock silhouette.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ tone = 'dark', size = 'md' }) => {
  const textClass = tone === 'light' ? 'text-white' : 'text-[#111113]';
  const dim = size === 'sm' ? 26 : 30;

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={tone === 'light' ? '#0C1A4B' : '#07102E'}
        />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="8.25"
          stroke="#19AEFD"
          strokeOpacity="0.25"
          strokeWidth="1"
        />
        {/* Left Cyan Wing (Mavada M geometry) */}
        <path d="M7.5 9.5L18 15.2V20.5L7.5 14.8V9.5Z" fill="#19AEFD" />
        {/* Right Deep Royal Wing + Pillar */}
        <path
          d="M28.5 9.5L18 15.2V20.5L23.8 17.3V24.6C23.8 26.2 25.1 27.5 26.7 27.5H25.6C27.2 27.5 28.5 26.2 28.5 24.6V9.5Z"
          fill="#132795"
        />
        <path
          d="M28.5 9.5L18 15.2V20.5L23.8 17.3V25.2C23.8 26.5 24.85 27.5 26.15 27.5C27.45 27.5 28.5 26.45 28.5 25.15V9.5Z"
          fill="#19AEFD"
          fillOpacity="0.16"
        />
        {/* Signature Green Droplet Accent */}
        <path
          d="M7.5 17.8C9.8 19.1 12.1 21.4 12.1 24.1C12.1 26.0 10.55 27.5 8.65 27.5H7.5V17.8Z"
          fill="#03B624"
        />
        {/* SmartLock Keyhole Overlay */}
        <rect x="14.75" y="19.5" width="6.5" height="7.5" rx="1.6" fill="#FFFFFF" />
        <path
          d="M16.1 19.5V18C16.1 16.95 16.95 16.1 18 16.1C19.05 16.1 19.9 16.95 19.9 18V19.5"
          stroke="#FFFFFF"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="18" cy="23.1" r="1.05" fill="#07102E" />
      </svg>
      <span
        className={`font-display ${
          size === 'sm' ? 'text-[15px]' : 'text-base'
        } font-bold tracking-tight ${textClass}`}
      >
        Mavada SmartLock
      </span>
    </span>
  );
};

interface MavadaCorporateLogoProps {
  variant?: 'card' | 'inline';
  className?: string;
}

/**
 * Preserves and displays the official uploaded Mavada Technologies corporate logo
 * undistorted and unmodified.
 */
export const MavadaCorporateLogo: React.FC<MavadaCorporateLogoProps> = ({
  variant = 'inline',
  className = '',
}) => {
  if (variant === 'card') {
    return (
      <div
        className={`inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-xs ${className}`}
      >
        <img
          src="/assets/aistudio/images__1__e2670960.jpeg"
          alt="Mavada Technologies official corporate logo"
          referrerPolicy="no-referrer"
          className="h-10 w-10 shrink-0 rounded-md object-contain"
        />
        <div className="leading-tight">
          <p className="font-display text-xs font-bold tracking-tight text-[#111113]">
            Mavada SmartLock
          </p>
          <p className="text-[11px] font-medium text-[#048A1A]">
            By Mavada Technologies
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <img
        src="/assets/aistudio/images__1__e2670960.jpeg"
        alt="Mavada Technologies official corporate logo"
        referrerPolicy="no-referrer"
        className="h-9 w-9 shrink-0 rounded-md bg-white object-contain p-0.5 ring-1 ring-slate-200"
      />
      <div className="leading-tight">
        <span className="block font-display text-xs font-semibold text-[#111113]">
          By Mavada Technologies
        </span>
        <span className="block text-[11px] text-slate-500">
          Enterprise Property Access
        </span>
      </div>
    </div>
  );
};
