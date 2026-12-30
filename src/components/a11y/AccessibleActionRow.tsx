import React from 'react';

export interface AccessibleActionRowProps {
  onActivate: () => void;
  primaryLabel?: string;
  primaryAriaCurrent?: React.AriaAttributes['aria-current'];
  primaryContent: React.ReactNode;
  secondaryActions?: React.ReactNode;
  className?: string;
  primaryClassName?: string;
  secondaryClassName?: string;
}

export const AccessibleActionRow: React.FC<AccessibleActionRowProps> = ({
  onActivate,
  primaryLabel,
  primaryAriaCurrent,
  primaryContent,
  secondaryActions,
  className = '',
  primaryClassName = '',
  secondaryClassName = '',
}) => {
  return (
    <div className={className}>
      <button
        type="button"
        onClick={onActivate}
        aria-label={primaryLabel}
        aria-current={primaryAriaCurrent}
        className={`flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/70 ${primaryClassName}`}
      >
        {primaryContent}
      </button>
      {secondaryActions ? (
        <div className={`shrink-0 flex items-center ${secondaryClassName}`}>
          {secondaryActions}
        </div>
      ) : null}
    </div>
  );
};
