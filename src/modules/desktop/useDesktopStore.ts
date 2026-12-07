import { create } from 'zustand';
import {
  DesktopNotification,
  DesktopNotificationInput,
  DesktopWindowState,
  SimulationApplication,
} from './types';

/**
 * Reactive state and pure window-management operations for the WORKSIM Virtual Desktop.
 * Separated intentionally from simulation engine domain state.
 */
export interface DesktopState {
  readonly registeredApps: readonly SimulationApplication[];
  readonly windows: readonly DesktopWindowState[];
  readonly activeWindowId: string | null;
  readonly nextZIndex: number;
  readonly startMenuOpen: boolean;
  readonly notificationsOpen: boolean;
  readonly notifications: readonly DesktopNotification[];
  registerApplications: (
    apps: readonly SimulationApplication[],
    autoOpenPermitted?: boolean,
  ) => void;
  openApplication: (appId: string) => DesktopWindowState | null;
  focusWindow: (windowId: string) => void;
  minimizeWindow: (windowId: string) => void;
  toggleMaximizeWindow: (windowId: string) => void;
  restoreWindow: (windowId: string) => void;
  closeWindow: (windowId: string) => void;
  moveWindow: (windowId: string, x: number, y: number) => void;
  toggleStartMenu: (open?: boolean) => void;
  toggleNotifications: (open?: boolean) => void;
  pushNotification: (input: DesktopNotificationInput) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  resetDesktop: () => void;
}

function getNextActiveWindowId(
  windows: readonly DesktopWindowState[],
): string | null {
  const visible = windows.filter((w) => !w.isMinimized);
  if (visible.length === 0) {
    return null;
  }
  return visible.reduce((highest, current) =>
    current.zIndex > highest.zIndex ? current : highest,
  ).windowId;
}

/**
 * Zustand store governing desktop window lifecycle, focus stacking, launcher, and notifications.
 */
export const useDesktopStore = create<DesktopState>((set, get) => ({
  registeredApps: [],
  windows: [],
  activeWindowId: null,
  nextZIndex: 10,
  startMenuOpen: false,
  notificationsOpen: false,
  notifications: [],

  registerApplications: (apps, autoOpenPermitted = false) => {
    set({
      registeredApps: [...apps],
      windows: [],
      activeWindowId: null,
      nextZIndex: 10,
      startMenuOpen: false,
      notificationsOpen: false,
    });

    if (autoOpenPermitted) {
      for (const app of apps) {
        if (app.openOnLaunch) {
          get().openApplication(app.id);
        }
      }
    }
  },

  openApplication: (appId) => {
    const { registeredApps, windows, nextZIndex } = get();
    const app = registeredApps.find((candidate) => candidate.id === appId);
    if (!app) {
      return null;
    }

    const existingForApp = windows.filter((w) => w.appId === appId);

    // Prevent duplicate windows unless explicitly enabled by the application registration.
    if (!app.allowMultipleInstances && existingForApp.length > 0) {
      const target = existingForApp[0];
      if (!target) return null;
      const newZ = nextZIndex + 1;
      const updated = windows.map((w) =>
        w.windowId === target.windowId
          ? { ...w, isMinimized: false, zIndex: newZ }
          : w,
      );
      set({
        windows: updated,
        activeWindowId: target.windowId,
        nextZIndex: newZ,
        startMenuOpen: false,
      });
      return updated.find((w) => w.windowId === target.windowId) ?? null;
    }

    const instanceNumber = existingForApp.length + 1;
    const cascadeOffset = (windows.length % 6) * 28;
    const newZ = nextZIndex + 1;
    const newWindow: DesktopWindowState = {
      windowId: `win-${appId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      appId: app.id,
      title:
        app.allowMultipleInstances && instanceNumber > 1
          ? `${app.name} (${instanceNumber})`
          : app.name,
      instanceNumber,
      x: 156 + cascadeOffset,
      y: 24 + cascadeOffset,
      width: app.initialWindowSize.width,
      height: app.initialWindowSize.height,
      zIndex: newZ,
      isMinimized: false,
      isMaximized: false,
    };

    set({
      windows: [...windows, newWindow],
      activeWindowId: newWindow.windowId,
      nextZIndex: newZ,
      startMenuOpen: false,
    });

    return newWindow;
  },

  focusWindow: (windowId) => {
    const { windows, nextZIndex } = get();
    const target = windows.find((w) => w.windowId === windowId);
    if (!target) return;
    const newZ = nextZIndex + 1;
    set({
      windows: windows.map((w) =>
        w.windowId === windowId
          ? { ...w, isMinimized: false, zIndex: newZ }
          : w,
      ),
      activeWindowId: windowId,
      nextZIndex: newZ,
      startMenuOpen: false,
    });
  },

  minimizeWindow: (windowId) => {
    const { windows } = get();
    const updated = windows.map((w) =>
      w.windowId === windowId ? { ...w, isMinimized: true } : w,
    );
    set({
      windows: updated,
      activeWindowId: getNextActiveWindowId(updated),
    });
  },

  toggleMaximizeWindow: (windowId) => {
    const { windows, nextZIndex } = get();
    const newZ = nextZIndex + 1;
    set({
      windows: windows.map((w) =>
        w.windowId === windowId
          ? { ...w, isMaximized: !w.isMaximized, isMinimized: false, zIndex: newZ }
          : w,
      ),
      activeWindowId: windowId,
      nextZIndex: newZ,
    });
  },

  restoreWindow: (windowId) => {
    const { windows, nextZIndex } = get();
    const target = windows.find((w) => w.windowId === windowId);
    if (!target) return;
    const newZ = nextZIndex + 1;
    set({
      windows: windows.map((w) =>
        w.windowId === windowId
          ? { ...w, isMinimized: false, isMaximized: false, zIndex: newZ }
          : w,
      ),
      activeWindowId: windowId,
      nextZIndex: newZ,
    });
  },

  closeWindow: (windowId) => {
    const { windows } = get();
    const remaining = windows.filter((w) => w.windowId !== windowId);
    set({
      windows: remaining,
      activeWindowId: getNextActiveWindowId(remaining),
    });
  },

  moveWindow: (windowId, x, y) => {
    set((state) => ({
      windows: state.windows.map((w) =>
        w.windowId === windowId
          ? { ...w, x: Math.max(8, x), y: Math.max(8, y) }
          : w,
      ),
    }));
  },

  toggleStartMenu: (open) => {
    set((state) => {
      const next = typeof open === 'boolean' ? open : !state.startMenuOpen;
      return {
        startMenuOpen: next,
        notificationsOpen: next ? false : state.notificationsOpen,
      };
    });
  },

  toggleNotifications: (open) => {
    set((state) => {
      const next = typeof open === 'boolean' ? open : !state.notificationsOpen;
      return {
        notificationsOpen: next,
        startMenuOpen: next ? false : state.startMenuOpen,
        notifications: next
          ? state.notifications.map((n) => ({ ...n, read: true }))
          : state.notifications,
      };
    });
  },

  pushNotification: (input) => {
    const entry: DesktopNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: input.title,
      message: input.message,
      tone: input.tone ?? 'info',
      sourceApp: input.sourceApp ?? 'System',
      timestamp: new Date().toISOString(),
      read: false,
    };
    set((state) => ({
      notifications: [entry, ...state.notifications].slice(0, 40),
    }));
  },

  markAllNotificationsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
  },

  clearNotifications: () => {
    set({ notifications: [] });
  },

  resetDesktop: () => {
    set({
      registeredApps: [],
      windows: [],
      activeWindowId: null,
      nextZIndex: 10,
      startMenuOpen: false,
      notificationsOpen: false,
      notifications: [],
    });
  },
}));
