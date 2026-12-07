import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { StickyNote, Terminal } from 'lucide-react';
import {
  DesktopShell,
  SampleNotesDemoApp,
  SimulationAppComponentProps,
  SimulationApplication,
  useDesktopStore,
} from '@/src/modules/desktop';
import { UserRole } from '@/src/types';

function SimpleSingleInstanceApp({ appId }: SimulationAppComponentProps) {
  return <div data-testid={`content-${appId}`}>Single instance body</div>;
}

const TEST_APPS: readonly SimulationApplication[] = [
  {
    id: 'app-single',
    name: 'Operations Console',
    description: 'Single-instance workspace console',
    icon: Terminal,
    component: SimpleSingleInstanceApp,
    permissions: [UserRole.Student],
    initialWindowSize: { width: 520, height: 380 },
    allowMultipleInstances: false,
    openOnLaunch: true,
  },
  {
    id: 'app-notes',
    name: 'Scratchpad Notes',
    description: 'Multi-instance notes editor',
    icon: StickyNote,
    component: SampleNotesDemoApp,
    permissions: [UserRole.Student],
    initialWindowSize: { width: 460, height: 400 },
    allowMultipleInstances: true,
    openOnLaunch: false,
  },
  {
    id: 'app-admin-only',
    name: 'Admin Diagnostics',
    description: 'Restricted to admin users',
    icon: Terminal,
    component: SimpleSingleInstanceApp,
    permissions: [UserRole.Admin],
    initialWindowSize: { width: 500, height: 360 },
  },
];

describe('Virtual Desktop dynamic registration and window manager', () => {
  beforeEach(() => {
    useDesktopStore.getState().resetDesktop();
  });

  it('registers permitted apps dynamically and filters out unauthorized apps', () => {
    render(
      <DesktopShell
        applications={TEST_APPS}
        userRole={UserRole.Student}
        userName="Maya Lin"
        workspaceTitle="Test Workspace"
        clockDisplay="09:00"
        onExitWorkspace={() => {}}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Open Operations Console' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Open Scratchpad Notes' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Open Admin Diagnostics' }),
    ).not.toBeInTheDocument();
  });

  it('prevents duplicate single-instance windows while allowing multi-instance windows', () => {
    render(
      <DesktopShell
        applications={TEST_APPS}
        userRole={UserRole.Student}
        userName="Maya Lin"
        workspaceTitle="Test Workspace"
        clockDisplay="09:00"
        onExitWorkspace={() => {}}
      />,
    );

    // Operations Console opened automatically on launch; clicking icon again must NOT duplicate it.
    fireEvent.click(
      screen.getByRole('button', { name: 'Open Operations Console' }),
    );
    expect(screen.getAllByTestId('content-app-single')).toHaveLength(1);

    // Scratchpad Notes allows multiple instances.
    fireEvent.click(
      screen.getByRole('button', { name: 'Open Scratchpad Notes' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Open Scratchpad Notes' }),
    );
    expect(screen.getAllByLabelText('Draft Content')).toHaveLength(2);
  });

  it('preserves application state when minimized and supports maximize/restore/close', () => {
    render(
      <DesktopShell
        applications={TEST_APPS}
        userRole={UserRole.Student}
        userName="Maya Lin"
        workspaceTitle="Test Workspace"
        clockDisplay="09:00"
        onExitWorkspace={() => {}}
      />,
    );

    // Open Scratchpad Notes and type into it
    fireEvent.click(
      screen.getByRole('button', { name: 'Open Scratchpad Notes' }),
    );
    const textarea = screen.getByLabelText('Draft Content');
    fireEvent.change(textarea, {
      target: { value: 'Preserved draft across minimize' },
    });

    // Minimize Scratchpad Notes
    fireEvent.click(
      screen.getByRole('button', { name: 'Minimize Scratchpad Notes' }),
    );
    const notesWin = useDesktopStore
      .getState()
      .windows.find((w) => w.appId === 'app-notes');
    expect(notesWin?.isMinimized).toBe(true);

    // Restore via taskbar switcher button
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Switch to Scratchpad Notes',
        pressed: false,
      }),
    );
    expect(screen.getByLabelText('Draft Content')).toHaveValue(
      'Preserved draft across minimize',
    );

    // Maximize and restore
    fireEvent.click(
      screen.getByRole('button', { name: 'Maximize Scratchpad Notes' }),
    );
    expect(
      useDesktopStore.getState().windows.find((w) => w.appId === 'app-notes')
        ?.isMaximized,
    ).toBe(true);

    fireEvent.click(
      screen.getByRole('button', { name: 'Restore Scratchpad Notes' }),
    );
    expect(
      useDesktopStore.getState().windows.find((w) => w.appId === 'app-notes')
        ?.isMaximized,
    ).toBe(false);

    // Close window safely
    fireEvent.click(
      screen.getByRole('button', { name: 'Close Scratchpad Notes' }),
    );
    expect(
      useDesktopStore.getState().windows.find((w) => w.appId === 'app-notes'),
    ).toBeUndefined();
  });
});
