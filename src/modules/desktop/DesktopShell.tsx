import { useEffect, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { UserRole } from '@/src/types';
import { formatRoleLabel } from '@/src/utils/format';
import { DesktopTaskbar } from './DesktopTaskbar';
import { DesktopWindow } from './DesktopWindow';
import { NotificationCenter } from './NotificationCenter';
import { StartMenu } from './StartMenu';
import { SimulationApplication } from './types';
import { useDesktopStore } from './useDesktopStore';

/**
 * Props accepted by the generic WORKSIM DesktopShell container.
 * Intentionally contains zero IT or Business track domain logic.
 */
export interface DesktopShellProps {
  readonly applications: readonly SimulationApplication[];
  readonly userRole: UserRole;
  readonly userName: string;
  readonly workspaceTitle: string;
  readonly workspaceSubtitle?: string;
  readonly clockDisplay: string;
  readonly clockSubLabel?: string;
  readonly headerActions?: ReactNode;
  readonly taskbarControls?: ReactNode;
  readonly onExitWorkspace: () => void;
}

/**
 * Reusable virtual desktop operating environment supporting dynamic app registration,
 * multi-window focus/minimize/maximize/restore/close management, launcher, and notifications.
 */
export function DesktopShell({
  applications,
  userRole,
  userName,
  workspaceTitle,
  workspaceSubtitle,
  clockDisplay,
  clockSubLabel,
  headerActions,
  taskbarControls,
  onExitWorkspace,
}: DesktopShellProps) {
  const permittedApps = applications.filter((app) =>
    app.permissions.includes(userRole),
  );

  const registerApplications = useDesktopStore(
    (state) => state.registerApplications,
  );
  const openApplication = useDesktopStore((state) => state.openApplication);
  const focusWindow = useDesktopStore((state) => state.focusWindow);
  const minimizeWindow = useDesktopStore((state) => state.minimizeWindow);
  const toggleMaximizeWindow = useDesktopStore(
    (state) => state.toggleMaximizeWindow,
  );
  const closeWindow = useDesktopStore((state) => state.closeWindow);
  const moveWindow = useDesktopStore((state) => state.moveWindow);
  const toggleStartMenu = useDesktopStore((state) => state.toggleStartMenu);
  const toggleNotifications = useDesktopStore(
    (state) => state.toggleNotifications,
  );
  const pushNotification = useDesktopStore((state) => state.pushNotification);
  const markAllNotificationsRead = useDesktopStore(
    (state) => state.markAllNotificationsRead,
  );
  const clearNotifications = useDesktopStore(
    (state) => state.clearNotifications,
  );

  const windows = useDesktopStore((state) => state.windows);
  const activeWindowId = useDesktopStore((state) => state.activeWindowId);
  const startMenuOpen = useDesktopStore((state) => state.startMenuOpen);
  const notificationsOpen = useDesktopStore(
    (state) => state.notificationsOpen,
  );
  const notifications = useDesktopStore((state) => state.notifications);

  useEffect(() => {
    registerApplications(permittedApps, true);
    // Register only when application IDs or role change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRole, applications.map((a) => a.id).join(',')]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative h-screen w-full overflow-hidden flex flex-col bg-slate-100 select-none">
      {/* Top Workplace Environment Bar */}
      <header className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={onExitWorkspace}
            aria-label="Return to Portal"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Portal</span>
          </Button>
          <div className="h-4 w-px bg-slate-200" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {workspaceTitle}
            </p>
            {workspaceSubtitle && (
              <p className="hidden md:block text-[11px] text-slate-500 truncate">
                {workspaceSubtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">{headerActions}</div>
      </header>

      {/* Desktop Canvas + Window Layer */}
      <main
        aria-label="Virtual desktop workspace"
        className="relative z-10 isolate flex-1 min-h-0 overflow-y-auto md:overflow-hidden bg-slate-100 p-4 sm:p-6"
        onMouseDown={() => {
          if (startMenuOpen) toggleStartMenu(false);
          if (notificationsOpen) toggleNotifications(false);
        }}
      >
        {/* Subtle grid background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(#cbd5e1 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        {/* Desktop Application Icons */}
        <div className="relative z-10 flex flex-wrap md:flex-col md:flex-wrap md:content-start md:max-h-full items-start gap-2.5 md:w-fit mb-4 md:mb-0">
          {permittedApps.map((app) => {
            const Icon = app.icon;
            return (
              <button
                key={app.id}
                type="button"
                aria-label={`Open ${app.name}`}
                onClick={() => openApplication(app.id)}
                className="w-[88px] flex flex-col items-center gap-1 p-2 rounded-xl bg-white/80 hover:bg-white border border-slate-200/80 hover:border-slate-300 shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <span className="h-9 w-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-medium text-slate-800 text-center leading-tight line-clamp-2">
                  {app.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Open Windows Layer */}
        <div className="relative z-20 flex flex-col gap-4 md:block md:static">
          {windows.map((win) => {
            const app = permittedApps.find((item) => item.id === win.appId);
            if (!app) return null;
            const AppComponent = app.component;

            return (
              <DesktopWindow
                key={win.windowId}
                windowState={win}
                app={app}
                isActive={win.windowId === activeWindowId}
                onFocus={() => focusWindow(win.windowId)}
                onMinimize={() => minimizeWindow(win.windowId)}
                onToggleMaximize={() => toggleMaximizeWindow(win.windowId)}
                onClose={() => closeWindow(win.windowId)}
                onMove={(x, y) => moveWindow(win.windowId, x, y)}
              >
                <AppComponent
                  appId={app.id}
                  windowId={win.windowId}
                  instanceNumber={win.instanceNumber}
                  notify={(input) =>
                    pushNotification({
                      ...input,
                      sourceApp: input.sourceApp ?? app.name,
                    })
                  }
                />
              </DesktopWindow>
            );
          })}
        </div>
      </main>

      {/* Overlays anchored above taskbar */}
      <StartMenu
        isOpen={startMenuOpen}
        apps={permittedApps}
        userName={userName}
        roleLabel={formatRoleLabel(userRole)}
        onLaunchApp={(appId) => openApplication(appId)}
        onExitWorkspace={onExitWorkspace}
      />

      <NotificationCenter
        isOpen={notificationsOpen}
        notifications={notifications}
        onMarkAllRead={markAllNotificationsRead}
        onClearAll={clearNotifications}
      />

      {/* Bottom Taskbar */}
      <DesktopTaskbar
        apps={permittedApps}
        windows={windows}
        activeWindowId={activeWindowId}
        startMenuOpen={startMenuOpen}
        unreadCount={unreadCount}
        clockDisplay={clockDisplay}
        clockSubLabel={clockSubLabel}
        clockControls={taskbarControls}
        onToggleStartMenu={() => toggleStartMenu()}
        onSelectWindow={(windowId) => {
          const target = windows.find((w) => w.windowId === windowId);
          if (!target) return;
          if (!target.isMinimized && activeWindowId === windowId) {
            minimizeWindow(windowId);
          } else {
            focusWindow(windowId);
          }
        }}
        onToggleNotifications={() => toggleNotifications()}
      />
    </div>
  );
}
