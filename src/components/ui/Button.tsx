import type { ButtonHTMLAttributes, ReactNode } from 'react';

/**
 * Supported visual variants for WORKSIM buttons.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

/**
 * Supported sizing options for WORKSIM buttons.
 */
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Props accepted by the shared Button primitive.
 */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly children: ReactNode;
}

const VARIANT_CLASSES: Readonly<Record<ButtonVariant, string>> = {
  primary:
    'bg-blue-700 text-white hover:bg-blue-800 border border-blue-700 focus-visible:ring-blue-600',
  secondary:
    'bg-slate-900 text-white hover:bg-slate-800 border border-slate-900 focus-visible:ring-slate-700',
  outline:
    'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300 focus-visible:ring-slate-500',
  danger:
    'bg-red-700 text-white hover:bg-red-800 border border-red-700 focus-visible:ring-red-600',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 border border-transparent focus-visible:ring-slate-500',
};

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
  sm: 'px-3 py-1.5 text-xs min-h-9',
  md: 'px-4 py-2 text-sm min-h-10',
  lg: 'px-5 py-2.5 text-sm min-h-11',
};

/**
 * Accessible, single-line button primitive with consistent focus states and padding rhythm.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  disabled = false,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
