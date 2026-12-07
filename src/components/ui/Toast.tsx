import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { create } from 'zustand';

/**
 * Semantic tone for transient toast notifications.
 */
export type ToastTone = 'info' | 'success' | 'warning' | 'error';

/**
 * Toast message item displayed in the floating toast stack.
 */
export interface ToastMessage {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly tone: ToastTone;
}

interface ToastStoreState {
  readonly toasts: readonly ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>, durationMs?: number) => string;
  dismissToast: (id: string) => void;
}

/**
 * Global toast notification store supporting timed dismissal.
 */
export const useToastStore = create<ToastStoreState>((set) => ({
  toasts: [],
  pushToast: (toast, durationMs = 4500) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts, { ...toast, id }].slice(-4),
    }));
    if (durationMs > 0 && typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((item) => item.id !== id),
        }));
      }, durationMs);
    }
    return id;
  },
  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((item) => item.id !== id),
    }));
  },
}));

function ToastIcon({ tone }: { readonly tone: ToastTone }) {
  switch (tone) {
    case 'success':
      return <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />;
    case 'warning':
      return <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />;
    case 'error':
      return <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />;
    case 'info':
      return <Info className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />;
  }
}

/**
 * Renders active toast notifications anchored to the bottom-right viewport corner.
 */
export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  const dismissToast = useToastStore((state) => state.dismissToast);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-14 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="bg-white border border-slate-200 rounded-lg shadow-lg px-4 py-3 flex items-start gap-3"
        >
          <ToastIcon tone={toast.tone} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-slate-600">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            aria-label={`Dismiss notification: ${toast.title}`}
            onClick={() => dismissToast(toast.id)}
            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
