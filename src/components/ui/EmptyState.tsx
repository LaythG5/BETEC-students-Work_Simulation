import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

/**
 * Props accepted by the EmptyState component.
 */
export interface EmptyStateProps {
  readonly title: string;
  readonly description: string;
  readonly icon?: ReactNode;
  readonly action?: ReactNode;
}

/**
 * Clean empty-state panel providing context and an optional recovery or creation CTA.
 */
export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6 border border-dashed border-slate-300 rounded-xl bg-slate-50/70">
      <div className="h-10 w-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
