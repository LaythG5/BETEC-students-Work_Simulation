import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, Pause, Play } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  ErrorState,
  LoadingState,
} from '@/src/components/ui';
import {
  DesktopShell,
  SimulationApplication,
  useDesktopStore,
} from '@/src/modules/desktop';
import {
  BUSINESS_WORKSIM_APPLICATIONS,
  useBusinessWorkspaceStore,
} from '@/src/modules/simulations/business';
import {
  ClockService,
  useSimulationStore,
} from '@/src/modules/simulations/core';
import {
  IT_WORKSIM_APPLICATIONS,
  useItWorkspaceStore,
} from '@/src/modules/simulations/it';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus, SimulationTrack } from '@/src/types';
import { formatTrackLabel } from '@/src/utils/format';

const TRACK_APPLICATIONS_MAP: Readonly<
  Record<SimulationTrack, readonly SimulationApplication[]>
> = {
  [SimulationTrack.IT]: IT_WORKSIM_APPLICATIONS,
  [SimulationTrack.Business]: BUSINESS_WORKSIM_APPLICATIONS,
};

/**
 * Authenticated student simulation workspace mounting the Virtual Desktop
 * and connecting it to the shared Simulation Engine session and track app registry.
 */
export function SimulationWorkspacePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const activeState = useSimulationStore((state) => state.activeState);
  const errorMessage = useSimulationStore((state) => state.errorMessage);
  const loadSession = useSimulationStore((state) => state.loadSession);
  const pauseActiveSession = useSimulationStore(
    (state) => state.pauseActiveSession,
  );
  const resumeActiveSession = useSimulationStore(
    (state) => state.resumeActiveSession,
  );
  const advanceClockMinutes = useSimulationStore(
    (state) => state.advanceClockMinutes,
  );
  const clearActiveSession = useSimulationStore(
    (state) => state.clearActiveSession,
  );
  const resetDesktop = useDesktopStore((state) => state.resetDesktop);
  const resetItWorkspace = useItWorkspaceStore((state) => state.resetWorkspace);
  const resetBusinessWorkspace = useBusinessWorkspaceStore(
    (state) => state.resetWorkspace,
  );

  const [loading, setLoading] = useState(true);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  useEffect(() => {
    if (!user || !sessionId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    loadSession(user, sessionId);
    setLoading(false);

    return () => {
      resetDesktop();
      resetItWorkspace();
      resetBusinessWorkspace();
    };
  }, [
    user,
    sessionId,
    loadSession,
    resetDesktop,
    resetItWorkspace,
    resetBusinessWorkspace,
  ]);

  const clockDisplay = useMemo(() => {
    if (!activeState) return '--:--';
    return ClockService.formatClockDisplay(activeState.simulatedCurrentTime);
  }, [activeState]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <LoadingState label="Initializing virtual workplace..." />
      </div>
    );
  }

  if (!user || !sessionId || !activeState) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <ErrorState
            title="Simulation session unavailable"
            message={
              errorMessage ??
              'This simulation session could not be restored or you do not have permission to open it.'
            }
            retryLabel="Return to Student Portal"
            onRetry={() => navigate('/student', { replace: true })}
          />
        </div>
      </div>
    );
  }

  const trackApps = TRACK_APPLICATIONS_MAP[activeState.track];
  const isPaused = activeState.status === SimulationStatus.Paused;
  const canPauseOrResume =
    activeState.status === SimulationStatus.InProgress ||
    activeState.status === SimulationStatus.Paused;

  function confirmExit() {
    setConfirmExitOpen(false);
    clearActiveSession();
    resetDesktop();
    resetItWorkspace();
    resetBusinessWorkspace();
    navigate('/student');
  }

  return (
    <>
      <DesktopShell
        applications={trackApps}
        userRole={user.role}
        userName={user.displayName}
        workspaceTitle={`${formatTrackLabel(activeState.track)} · ${activeState.companyName}`}
        workspaceSubtitle={activeState.scenarioTitle}
        clockDisplay={clockDisplay}
        clockSubLabel={isPaused ? 'Clock Paused' : 'Shift Clock'}
        onExitWorkspace={() => setConfirmExitOpen(true)}
        headerActions={
          canPauseOrResume ? (
            <div className="flex items-center gap-2">
              {!isPaused && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => advanceClockMinutes(user, 15)}
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>+15m</span>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  isPaused
                    ? resumeActiveSession(user)
                    : pauseActiveSession(user)
                }
              >
                {isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Resume Shift</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause Shift</span>
                  </>
                )}
              </Button>
            </div>
          ) : undefined
        }
      />

      <ConfirmDialog
        isOpen={confirmExitOpen}
        title="Return to Student Portal?"
        message="Your simulation progress, shift clock time, tasks, and evidence are automatically saved. You can resume this session anytime from your dashboard."
        confirmLabel="Exit to Portal"
        cancelLabel="Stay in Workspace"
        onConfirm={confirmExit}
        onCancel={() => setConfirmExitOpen(false)}
      />
    </>
  );
}
