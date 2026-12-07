import { useId, useState, type ReactNode } from 'react';

/**
 * Props accepted by the accessible Tooltip component.
 */
export interface TooltipProps {
  readonly content: string;
  readonly position?: 'top' | 'bottom';
  readonly children: ReactNode;
}

/**
 * Hover and keyboard-focus accessible tooltip wrapper.
 */
export function Tooltip({
  content,
  position = 'top',
  children,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const tooltipId = useId();

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      aria-describedby={visible ? tooltipId : undefined}
    >
      {children}
      {visible && (
        <span
          id={tooltipId}
          role="tooltip"
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-50 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white shadow-md ${
            position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {content}
        </span>
      )}
    </span>
  );
}
