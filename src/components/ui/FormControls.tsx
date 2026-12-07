import React from 'react';

interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({ id, label, hint, error, children }) => {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
};

export const TextInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...props
}) => {
  return (
    <input
      {...props}
      className={`w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111113] placeholder:text-slate-400 transition-colors focus:border-[#0E148B] focus:outline-none focus:ring-2 focus:ring-[#19AEFD]/25 ${className}`}
    />
  );
};

export const SelectInput: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...props
}) => {
  return (
    <select
      {...props}
      className={`w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111113] transition-colors focus:border-[#0E148B] focus:outline-none focus:ring-2 focus:ring-[#19AEFD]/25 ${className}`}
    >
      {children}
    </select>
  );
};

export const TextAreaInput: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({
  className = '',
  ...props
}) => {
  return (
    <textarea
      {...props}
      className={`w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#111113] placeholder:text-slate-400 transition-colors focus:border-[#0E148B] focus:outline-none focus:ring-2 focus:ring-[#19AEFD]/25 ${className}`}
    />
  );
};
