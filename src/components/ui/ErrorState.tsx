import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

/**
 * Props accepted by the ErrorState component.
 */
export interface ErrorStateProps {
  readonly title?: string;
  readonly message: string;
  readonly retryLabel?: string;
  readonly onRetry?: () => void;
}

/**
 * Accessible error recovery panel for failed domain or state operations.
 */
export function ErrorState({
  title = 'Unable to complete request',
  message,
  retryLabel = 'Try Again',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center text-center py-8 px-6 border border-red-200 rounded-xl bg-red-50/70"
    >
      <div className="h-10 w-10 rounded-lg bg-white border border-red-200 flex items-center justify-center text-red-700">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-red-950">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-red-900">
        {message}
      </p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
