import React from 'react';
import { getAccessibleAccentPair } from '../../utils/geometry';

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'indigo'
  | 'violet'
  | 'emerald'
  | 'amber'
  | 'sky'
  | 'rose';

const TONE_CLASSES: Record<
  Exclude<BadgeTone, 'neutral' | 'accent'>,
  { light: string; dark: string }
> = {
  indigo: {
    light: 'bg-indigo-100 text-indigo-800',
    dark: 'bg-indigo-950 text-indigo-200',
  },
  violet: {
    light: 'bg-violet-100 text-violet-800',
    dark: 'bg-violet-950 text-violet-200',
  },
  emerald: {
    light: 'bg-emerald-100 text-emerald-800',
    dark: 'bg-emerald-950 text-emerald-200',
  },
  amber: {
    light: 'bg-amber-100 text-amber-900',
    dark: 'bg-amber-950 text-amber-200',
  },
  sky: {
    light: 'bg-sky-100 text-sky-800',
    dark: 'bg-sky-950 text-sky-200',
  },
  rose: {
    light: 'bg-rose-100 text-rose-800',
    dark: 'bg-rose-950 text-rose-200',
  },
};

const ACTIVE_PILL_CLASSES: Record<'indigo' | 'emerald' | 'neutral' | 'accent', string> = {
  indigo: 'bg-indigo-950 text-white',
  emerald: 'bg-emerald-950 text-white',
  neutral: 'bg-zinc-950 text-white',
  accent: 'bg-zinc-950 text-white',
};

export interface StatusBadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  darkMode?: boolean;
  customColor?: string;
  as?: 'span' | 'kbd';
  className?: string;
  title?: string;
}

/**
 * Shared WCAG AA badge primitive that always pairs explicit background and
 * foreground colors (avoiding WCAG 2.2 Common Failure F24) and auto-computes
 * an accessible pair for dynamic user/theme/widget accent fills.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  children,
  tone = 'neutral',
  darkMode = false,
  customColor,
  as = 'span',
  className = '',
  title,
}) => {
  const Tag = as;

  if (customColor) {
    const pair = getAccessibleAccentPair(customColor);
    return (
      <Tag
        title={title}
        className={className}
        style={{ backgroundColor: pair.backgroundColor, color: pair.color }}
      >
        {children}
      </Tag>
    );
  }

  if (tone === 'neutral') {
    return (
      <Tag
        title={title}
        className={className}
        style={{
          backgroundColor: 'var(--studio-badge-bg)',
          color: 'var(--studio-badge-fg)',
        }}
      >
        {children}
      </Tag>
    );
  }

  if (tone === 'accent') {
    return (
      <Tag
        title={title}
        className={className}
        style={{
          backgroundColor: 'var(--studio-accent-bg)',
          color: 'var(--studio-accent-fg)',
        }}
      >
        {children}
      </Tag>
    );
  }

  const toneCls = darkMode ? TONE_CLASSES[tone].dark : TONE_CLASSES[tone].light;
  return (
    <Tag title={title} className={`${toneCls} ${className}`.trim()}>
      {children}
    </Tag>
  );
};

export interface ThemePillProps {
  children: React.ReactNode;
  active?: boolean;
  tone?: 'neutral' | 'indigo' | 'emerald' | 'accent';
  darkMode?: boolean;
  as?: 'span' | 'kbd';
  className?: string;
  title?: string;
}

/**
 * Shared WCAG AA count/shortcut pill for active and inactive buttons, tabs,
 * and command palette rows. Replaces translucent `bg-white/20 text-white` and
 * low-contrast `bg-zinc-500/12 text-zinc-500` chips.
 */
export const ThemePill: React.FC<ThemePillProps> = ({
  children,
  active = false,
  tone = 'neutral',
  darkMode = false,
  as = 'span',
  className = '',
  title,
}) => {
  if (active) {
    const Tag = as;
    return (
      <Tag
        title={title}
        className={`${ACTIVE_PILL_CLASSES[tone]} ${className}`.trim()}
      >
        {children}
      </Tag>
    );
  }

  return (
    <StatusBadge
      as={as}
      tone={tone}
      darkMode={darkMode}
      className={className}
      title={title}
    >
      {children}
    </StatusBadge>
  );
};
