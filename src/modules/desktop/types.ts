import type { ComponentType } from 'react';
import { UserRole } from '@/src/types';

/**
 * Notification payload passed to registered desktop applications without exposing window manager internals.
 */
export interface DesktopNotificationInput {
  readonly title: string;
  readonly message: string;
  readonly tone?: 'info' | 'success' | 'warning' | 'error';
  readonly sourceApp?: string;
}

/**
 * Props injected into dynamically registered desktop applications.
 * Applications intentionally do not receive window manager mutation controls.
 */
export interface SimulationAppComponentProps {
  readonly appId: string;
  readonly windowId: string;
  readonly instanceNumber: number;
  readonly notify: (input: DesktopNotificationInput) => void;
}

/**
 * Dynamic application registration contract implemented by simulation tracks and demo modules.
 */
export interface SimulationApplication {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly icon: ComponentType<{ className?: string }>;
  readonly component: ComponentType<SimulationAppComponentProps>;
  readonly permissions: readonly UserRole[];
  readonly initialWindowSize: {
    readonly width: number;
    readonly height: number;
  };
  readonly allowMultipleInstances?: boolean;
  readonly openOnLaunch?: boolean;
}

/**
 * Runtime state for a single managed desktop window.
 */
export interface DesktopWindowState {
  readonly windowId: string;
  readonly appId: string;
  readonly title: string;
  readonly instanceNumber: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly zIndex: number;
  readonly isMinimized: boolean;
  readonly isMaximized: boolean;
}

/**
 * Notification item stored in the virtual desktop notification center.
 */
export interface DesktopNotification {
  readonly id: string;
  readonly title: string;
  readonly message: string;
  readonly tone: 'info' | 'success' | 'warning' | 'error';
  readonly sourceApp: string;
  readonly timestamp: string;
  readonly read: boolean;
}
