import type { ReactNode } from 'react';

/**
 * Props for the flat single-elevation SurfaceCard container.
 */
export interface SurfaceCardProps {
  readonly title?: string;
  readonly description?: string;
  readonly actions?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * Single-elevation bordered surface card following WORKSIM spacing and hairline divider rules.
 */
export function SurfaceCard({
  title,
  description,
  actions,
  children,
  className = '',
}: SurfaceCardProps) {
  return (
    <section
      className={`bg-white border border-slate-200 rounded-xl ${className}`}
    >
      {(title || description || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div className="min-w-0">
            {title && (
              <h2 className="text-base font-semibold text-slate-900">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-1 text-sm text-slate-600">{description}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className="p-6">{children}</div>
    </section>
  );
}
