import { useState } from 'react';
import { LogOut, Search } from 'lucide-react';
import { SimulationApplication } from './types';

/**
 * Props accepted by the desktop StartMenu application launcher.
 */
export interface StartMenuProps {
  readonly isOpen: boolean;
  readonly apps: readonly SimulationApplication[];
  readonly userName: string;
  readonly roleLabel: string;
  readonly onLaunchApp: (appId: string) => void;
  readonly onExitWorkspace: () => void;
}

/**
 * Searchable desktop application launcher positioned above the taskbar.
 */
export function StartMenu({
  isOpen,
  apps,
  userName,
  roleLabel,
  onLaunchApp,
  onExitWorkspace,
}: StartMenuProps) {
  const [query, setQuery] = useState('');

  if (!isOpen) {
    return null;
  }

  const normalized = query.trim().toLowerCase();
  const filteredApps = normalized
    ? apps.filter(
        (app) =>
          app.name.toLowerCase().includes(normalized) ||
          (app.description?.toLowerCase().includes(normalized) ?? false),
      )
    : apps;

  return (
    <nav
      aria-label="Application launcher"
      className="absolute bottom-14 left-3 z-50 w-80 max-w-[calc(100vw-24px)] bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
    >
      <div className="p-3.5 border-b border-slate-200 bg-slate-50">
        <p className="text-xs font-semibold text-slate-900">WORKSIM Launcher</p>
        <div className="mt-2 relative">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search workplace apps..."
            aria-label="Search workplace apps"
            className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="max-h-64 overflow-y-auto p-2 space-y-1">
        {filteredApps.length === 0 ? (
          <p className="px-3 py-4 text-xs text-slate-500 text-center">
            No matching applications registered.
          </p>
        ) : (
          filteredApps.map((app) => {
            const Icon = app.icon;
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => onLaunchApp(app.id)}
                className="w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <span className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-900 truncate">
                    {app.name}
                  </span>
                  {app.description && (
                    <span className="block text-xs text-slate-500 line-clamp-1">
                      {app.description}
                    </span>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="px-3.5 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {userName}
          </p>
          <p className="text-[11px] text-slate-500 truncate">{roleLabel}</p>
        </div>
        <button
          type="button"
          onClick={onExitWorkspace}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Exit Desktop</span>
        </button>
      </div>
    </nav>
  );
}
