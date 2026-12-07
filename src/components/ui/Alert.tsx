import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

/**
 * Semantic tone for inline notification banners.
 */
export type AlertTone = 'info' | 'warning' | 'error' | 'success';

/**
 * Props for the inline Alert banner component.
 */
export interface AlertProps {
  readonly tone?: AlertTone;
  readonly title: string;
  readonly children: ReactNode;
  readonly className?: string;
}

const TONE_STYLES: Readonly<
  Record<AlertTone, { container: string; iconColor: string }>
> = {
  info: {
    container: 'bg-slate-50 border-slate-300 text-slate-800',
    iconColor: 'text-blue-700',
  },
  warning: {
    container: 'bg-amber-50 border-amber-300 text-amber-950',
    iconColor: 'text-amber-700',
  },
  error: {
    container: 'bg-red-50 border-red-300 text-red-950',
    iconColor: 'text-red-700',
  },
  success: {
    container: 'bg-emerald-50 border-emerald-300 text-emerald-950',
    iconColor: 'text-emerald-700',
  },
};

function renderToneIcon(tone: AlertTone, iconColor: string) {
  switch (tone) {
    case 'warning':
      return <ShieldAlert className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />;
    case 'error':
      return <AlertCircle className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />;
    case 'success':
      return <CheckCircle2 className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />;
    case 'info':
      return <Info className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />;
  }
}

/**
 * Accessible alert callout using full hairline borders and explicit icon + text labeling.
 */
export function Alert({
  tone = 'info',
  title,
  children,
  className = '',
}: AlertProps) {
  const styles = TONE_STYLES[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${styles.container} ${className}`}
    >
      {renderToneIcon(tone, styles.iconColor)}
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <div className="mt-0.5 text-sm opacity-90">{children}</div>
      </div>
    </div>
  );
}
