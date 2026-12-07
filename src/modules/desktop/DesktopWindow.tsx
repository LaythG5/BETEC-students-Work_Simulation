import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { DesktopWindowState, SimulationApplication } from './types';

/**
 * Props accepted by the DesktopWindow chrome wrapper.
 */
export interface DesktopWindowProps {
  readonly windowState: DesktopWindowState;
  readonly app: SimulationApplication;
  readonly isActive: boolean;
  readonly onFocus: () => void;
  readonly onMinimize: () => void;
  readonly onToggleMaximize: () => void;
  readonly onClose: () => void;
  readonly onMove: (x: number, y: number) => void;
  readonly children: ReactNode;
}

/**
 * Managed application window frame supporting pointer dragging, focus elevation,
 * minimize (preserving mounted DOM/React state), maximize/restore, and safe close.
 */
export function DesktopWindow({
  windowState,
  app,
  isActive,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  onMove,
  children,
}: DesktopWindowProps) {
  const Icon = app.icon;
  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    onFocus();
    if (windowState.isMaximized) return;
    if ((event.target as HTMLElement).closest('button')) return;

    dragOriginRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: windowState.x,
      originY: windowState.y,
    };

    function handlePointerMove(moveEvent: PointerEvent) {
      if (!dragOriginRef.current) return;
      const dx = moveEvent.clientX - dragOriginRef.current.startX;
      const dy = moveEvent.clientY - dragOriginRef.current.startY;
      onMove(dragOriginRef.current.originX + dx, dragOriginRef.current.originY + dy);
    }

    function handlePointerUp() {
      dragOriginRef.current = null;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }

  // Keep minimized windows mounted in the DOM (hidden via CSS) so internal React app state is preserved.
  const visibilityClass = windowState.isMinimized ? 'hidden' : 'flex';

  const positionStyle = windowState.isMaximized
    ? undefined
    : {
        left: `${windowState.x}px`,
        top: `${windowState.y}px`,
        width: `min(${windowState.width}px, calc(100vw - 24px))`,
        height: `min(${windowState.height}px, calc(100vh - 96px))`,
        zIndex: windowState.zIndex,
      };

  return (
    <section
      role="dialog"
      aria-label={windowState.title}
      aria-hidden={windowState.isMinimized}
      data-testid={`desktop-window-${windowState.windowId}`}
      data-minimized={windowState.isMinimized ? 'true' : 'false'}
      data-maximized={windowState.isMaximized ? 'true' : 'false'}
      onMouseDown={onFocus}
      style={
        windowState.isMaximized
          ? { zIndex: windowState.zIndex }
          : positionStyle
      }
      className={`${visibilityClass} flex-col bg-white border rounded-xl overflow-hidden transition-shadow duration-150 ${
        windowState.isMaximized
          ? 'absolute inset-2 sm:inset-3 shadow-2xl border-slate-300'
          : 'max-md:relative max-md:inset-auto max-md:!left-0 max-md:!top-0 max-md:!w-full max-md:!h-[520px] md:absolute shadow-xl'
      } ${isActive ? 'border-slate-400 ring-1 ring-blue-600/20' : 'border-slate-200'}`}
    >
      {/* Window Titlebar */}
      <div
        onPointerDown={handlePointerDown}
        onDoubleClick={onToggleMaximize}
        className={`h-11 px-3.5 flex items-center justify-between gap-3 border-b select-none shrink-0 ${
          isActive
            ? 'bg-slate-900 text-white border-slate-800'
            : 'bg-slate-100 text-slate-800 border-slate-200'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon className="h-4 w-4 shrink-0 opacity-90" aria-hidden="true" />
          <h2 className="text-xs font-semibold truncate">{windowState.title}</h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onMinimize}
            aria-label={`Minimize ${windowState.title}`}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              isActive
                ? 'hover:bg-slate-700 text-slate-200'
                : 'hover:bg-slate-200 text-slate-600'
            }`}
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={
              windowState.isMaximized
                ? `Restore ${windowState.title}`
                : `Maximize ${windowState.title}`
            }
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              isActive
                ? 'hover:bg-slate-700 text-slate-200'
                : 'hover:bg-slate-200 text-slate-600'
            }`}
          >
            {windowState.isMaximized ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${windowState.title}`}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              isActive
                ? 'hover:bg-red-600 text-slate-200 hover:text-white'
                : 'hover:bg-red-100 text-slate-600 hover:text-red-700'
            }`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Application Viewport */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-white">{children}</div>
    </section>
  );
}
