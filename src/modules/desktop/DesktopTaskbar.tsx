import type { ReactNode } from 'react';
import { Bell, LayoutGrid } from 'lucide-react';
import { DesktopWindowState, SimulationApplication } from './types';

/**
 * Props accepted by the bottom DesktopTaskbar component.
 */
export interface DesktopTaskbarProps {
  readonly apps: readonly SimulationApplication[];
  readonly windows: readonly DesktopWindowState[];
  readonly activeWindowId: string | null;
  readonly startMenuOpen: boolean;
  readonly unreadCount: number;
  readonly clockDisplay: string;
  readonly clockSubLabel?: string;
  readonly clockControls?: ReactNode;
  readonly onToggleStartMenu: () => void;
  readonly onSelectWindow: (windowId: string) => void;
  readonly onToggleNotifications: () => void;
}

/**
 * Bottom operating-environment taskbar managing application launcher, open window switching,
 * clock status, and notification tray access.
 */
export function DesktopTaskbar({
  apps,
  windows,
  activeWindowId,
  startMenuOpen,
  unreadCount,
  clockDisplay,
  clockSubLabel,
  clockControls,
  onToggleStartMenu,
  onSelectWindow,
  onToggleNotifications,
}: DesktopTaskbarProps) {
  return (
    <footer
      aria-label="Desktop taskbar"
      className="h-12 bg-slate-900 text-slate-100 border-t border-slate-800 px-3 flex items-center justify-between gap-3 shrink-0 z-40"
    >
      {/* Left: Start / Launcher + Open Window Switcher */}
      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-x-auto">
        <button
          type="button"
          onClick={onToggleStartMenu}
          aria-expanded={startMenuOpen}
          aria-label="Open application launcher"
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            startMenuOpen
              ? 'bg-blue-700 text-white'
              : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
          <span>WORKSIM</span>
        </button>

        <div className="h-5 w-px bg-slate-700 shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-1.5 min-w-0">
          {windows.map((win) => {
            const app = apps.find((item) => item.id === win.appId);
            const Icon = app?.icon;
            const isCurrent = win.windowId === activeWindowId && !win.isMinimized;

            return (
              <button
                key={win.windowId}
                type="button"
                aria-label={`Switch to ${win.title}`}
                onClick={() => onSelectWindow(win.windowId)}
                aria-pressed={isCurrent}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap max-w-44 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-slate-700 text-white border border-slate-600'
                    : win.isMinimized
                      ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                <span className="truncate">{win.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Clock, Optional Clock Controls & Notifications */}
      <div className="flex items-center gap-2.5 shrink-0">
        {clockControls}

        <div className="hidden sm:flex flex-col items-end leading-tight px-2">
          <span className="font-mono text-xs font-medium text-white tabular-nums">
            {clockDisplay}
          </span>
          {clockSubLabel && (
            <span className="text-[10px] text-slate-400 whitespace-nowrap">
              {clockSubLabel}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleNotifications}
          aria-label={`Notifications (${unreadCount} unread)`}
          className="relative inline-flex items-center justify-center h-8 w-8 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-[10px] font-mono font-semibold text-white flex items-center justify-center tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>
      </div>
    </footer>
  );
}
