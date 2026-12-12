import React from 'react';

interface BrandMarkProps {
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md';
}

/**
 * Mavada SmartLock brand mark featuring the official attached Mavada Technologies logo.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ tone = 'dark', size = 'md' }) => {
  const textClass = tone === 'light' ? 'text-white' : 'text-[#111113]';
  const subTextClass = tone === 'light' ? 'text-[#19AEFD]' : 'text-[#048A1A]';
  const boxDim = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        className={`flex ${boxDim} shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 ${
          tone === 'light'
            ? 'shadow-xs ring-1 ring-[#19AEFD]/45'
            : 'shadow-2xs ring-1 ring-[#B6D8FF]'
        }`}
      >
        <img
          src="/assets/aistudio/images__1__e2670960.jpeg"
          alt="Mavada Technologies official logo"
          width={36}
          height={36}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
        />
      </span>
      <span className="leading-tight">
        <span
          className={`block font-display ${
            size === 'sm' ? 'text-[14px]' : 'text-[15px]'
          } font-bold tracking-tight ${textClass}`}
        >
          Mavada SmartLock
        </span>
        {size === 'md' && (
          <span className={`block text-[10px] font-semibold tracking-wide ${subTextClass}`}>
            By Mavada Technologies
          </span>
        )}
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
        className={`inline-flex items-center gap-3 rounded-xl border border-[#B6D8FF] bg-white px-3.5 py-2 shadow-xs ${className}`}
      >
        <img
          src="/assets/aistudio/images__1__e2670960.jpeg"
          alt="Mavada Technologies official corporate logo"
          width={44}
          height={44}
          referrerPolicy="no-referrer"
          className="h-11 w-11 shrink-0 rounded-md object-contain"
        />
        <div className="leading-tight">
          <p className="font-display text-xs font-bold tracking-tight text-[#0E148B]">
            Mavada SmartLock
          </p>
          <p className="text-[11px] font-semibold text-[#048A1A]">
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
        width={40}
        height={40}
        referrerPolicy="no-referrer"
        className="h-10 w-10 shrink-0 rounded-md bg-white object-contain p-0.5 ring-1 ring-slate-200"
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
