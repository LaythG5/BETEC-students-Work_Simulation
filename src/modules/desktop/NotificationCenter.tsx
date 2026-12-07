import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { DesktopNotification } from './types';

/**
 * Props accepted by the desktop NotificationCenter drawer.
 */
export interface NotificationCenterProps {
  readonly isOpen: boolean;
  readonly notifications: readonly DesktopNotification[];
  readonly onMarkAllRead: () => void;
  readonly onClearAll: () => void;
}

/**
 * Slide-up notification drawer anchored to the desktop taskbar.
 */
export function NotificationCenter({
  isOpen,
  notifications,
  onMarkAllRead,
  onClearAll,
}: NotificationCenterProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <aside
      aria-label="Desktop notification center"
      className="absolute bottom-14 right-3 z-50 w-96 max-w-[calc(100vw-24px)] bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-slate-600" aria-hidden="true" />
          <h2 className="text-xs font-semibold text-slate-900">
            Workspace Notifications
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-slate-600 hover:bg-slate-200 cursor-pointer"
          >
            <CheckCheck className="h-3 w-3" aria-hidden="true" />
            <span>Read all</span>
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-slate-600 hover:bg-slate-200 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-slate-200">
        {notifications.length === 0 ? (
          <p className="px-4 py-8 text-xs text-slate-500 text-center">
            No workspace notifications yet.
          </p>
        ) : (
          notifications.map((item) => (
            <div key={item.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="font-medium text-slate-700">{item.sourceApp}</span>
                <span className="font-mono tabular-nums">
                  {new Date(item.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-900">
                {item.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                {item.message}
              </p>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
