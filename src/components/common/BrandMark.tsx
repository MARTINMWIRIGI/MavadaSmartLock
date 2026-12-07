import React from 'react';

interface BrandMarkProps {
  tone?: 'dark' | 'light';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ tone = 'dark' }) => {
  const textClass = tone === 'light' ? 'text-white' : 'text-slate-900';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="7" fill="#0A192F" />
        <path
          d="M16 5.5L8 8.75V15.6C8 20.9 11.4 25.7 16 27.25C20.6 25.7 24 20.9 24 15.6V8.75L16 5.5Z"
          stroke="#3B82F6"
          strokeWidth="1.75"
          strokeLinejoin="round"
          fill="#112442"
        />
        <rect x="12.5" y="14.5" width="7" height="6" rx="1.25" fill="#FFFFFF" />
        <path
          d="M14 14.5V12.75C14 11.65 14.9 10.75 16 10.75C17.1 10.75 18 11.65 18 12.75V14.5"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className={`font-display text-base font-bold tracking-tight ${textClass}`}>
        Mavada SmartLock
      </span>
    </span>
  );
};
