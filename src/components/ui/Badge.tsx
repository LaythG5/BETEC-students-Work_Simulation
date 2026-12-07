import type { ReactNode } from 'react';

/**
 * Semantic tone variants for WORKSIM status badges.
 */
export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/**
 * Props accepted by the Badge component.
 */
export interface BadgeProps {
  readonly tone?: BadgeTone;
  readonly icon?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}

const BADGE_TONES: Readonly<Record<BadgeTone, string>> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  info: 'bg-blue-50 text-blue-800 border-blue-200',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-900 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
};

/**
 * Restrained rectangular status indicator with crisp border and explicit text/icon semantics.
 */
export function Badge({
  tone = 'neutral',
  icon,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${BADGE_TONES[tone]} ${className}`}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}
