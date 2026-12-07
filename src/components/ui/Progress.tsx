/**
 * Props accepted by the Progress indicator component.
 */
export interface ProgressProps {
  readonly label: string;
  readonly value: number;
  readonly max?: number;
  readonly showPercentage?: boolean;
  readonly tone?: 'primary' | 'success' | 'warning';
}

const BAR_TONES: Readonly<Record<NonNullable<ProgressProps['tone']>, string>> = {
  primary: 'bg-blue-700',
  success: 'bg-emerald-600',
  warning: 'bg-amber-600',
};

/**
 * Accessible horizontal progress bar with tabular numeric percentage readout.
 */
export function Progress({
  label,
  value,
  max = 100,
  showPercentage = true,
  tone = 'primary',
}: ProgressProps) {
  const safeMax = max <= 0 ? 100 : max;
  const clamped = Math.max(0, Math.min(safeMax, value));
  const percent = Math.round((clamped / safeMax) * 100);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-4 text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        {showPercentage && (
          <span className="font-mono text-slate-600 tabular-nums">
            {percent}%
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ${BAR_TONES[tone]}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
