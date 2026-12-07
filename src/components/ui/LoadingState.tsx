import { Loader2 } from 'lucide-react';

/**
 * Props accepted by the LoadingState component.
 */
export interface LoadingStateProps {
  readonly label?: string;
  readonly compact?: boolean;
}

/**
 * Accessible loading indicator matching workspace surface proportions.
 */
export function LoadingState({
  label = 'Loading workspace data...',
  compact = false,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-3 text-sm text-slate-600 ${
        compact ? 'py-4' : 'py-12'
      }`}
    >
      <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
