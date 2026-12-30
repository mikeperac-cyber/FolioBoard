import React from 'react';
import { AlertCircle } from 'lucide-react';

export interface FormFieldErrorProps {
  id: string;
  message?: string | null;
  variant?: 'inline' | 'banner';
  className?: string;
}

export const FormFieldError: React.FC<FormFieldErrorProps> = ({
  id,
  message,
  variant = 'inline',
  className = '',
}) => {
  if (!message) return null;

  const baseCls =
    variant === 'banner'
      ? 'flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-500 text-xs font-medium'
      : 'flex items-center gap-1.5 text-[11px] font-medium text-rose-500 pt-0.5';

  return (
    <div id={id} role="alert" className={`${baseCls} ${className}`.trim()}>
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
};
