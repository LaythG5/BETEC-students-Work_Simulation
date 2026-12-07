import { CheckCircle2, Clock, FastForward, Send } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Progress,
  useToastStore,
} from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import {
  ClockService,
  EngineTaskStatus,
  TaskPriority,
  useSimulationStore,
} from '../../core';

function priorityTone(priority: TaskPriority) {
  switch (priority) {
    case TaskPriority.Urgent:
      return 'danger';
    case TaskPriority.High:
      return 'warning';
    case TaskPriority.Medium:
      return 'info';
    case TaskPriority.Low:
      return 'neutral';
  }
}

function statusTone(status: EngineTaskStatus) {
  switch (status) {
    case EngineTaskStatus.Completed:
      return 'success';
    case EngineTaskStatus.InProgress:
      return 'info';
    case EngineTaskStatus.Blocked:
      return 'danger';
    case EngineTaskStatus.Pending:
      return 'neutral';
  }
}

const BUSINESS_MILESTONE_OFFSETS = [15, 100, 210, 330, 435] as const;

/**
 * Business Tasks application synced with the shared simulation engine task queue
 * and 09:00–17:00 shift clock progression controls.
 */
export function BusinessTasksApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const advanceClockMinutes = useSimulationStore(
    (state) => state.advanceClockMinutes,
  );
  const submitActiveSession = useSimulationStore(
    (state) => state.submitActiveSession,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  if (!activeState) {
    return (
      <div className="p-6">
        <EmptyState
          title="No active task queue"
          description="Launch a Business WORKSIM shift to view assignments."
        />
      </div>
    );
  }

  const completedCount = activeState.tasks.filter(
    (t) => t.status === EngineTaskStatus.Completed,
  ).length;
  const elapsedMinutes = ClockService.getElapsedMinutes(
    activeState.simulatedStartTime,
    activeState.simulatedCurrentTime,
  );
  const nextMilestone = BUSINESS_MILESTONE_OFFSETS.find(
    (m) => m > elapsedMinutes,
  );
  const isPaused = activeState.status === SimulationStatus.Paused;
  const isSubmitted =
    activeState.status === SimulationStatus.Submitted ||
    activeState.status === SimulationStatus.Assessed;

  function handleAdvance(minutes: number) {
    const beforeActive = activeState?.activeEventIds.length ?? 0;
    const ok = advanceClockMinutes(user, minutes);
    if (ok) {
      const updated = useSimulationStore.getState().activeState;
      const clockNow = updated
        ? ClockService.formatClockDisplay(updated.simulatedCurrentTime)
        : '';
      if ((updated?.activeEventIds.length ?? 0) > beforeActive) {
        notify({
          title: `Business Shift Update at ${clockNow}`,
          message: 'New email, financial file, or management request arrived.',
          tone: 'warning',
        });
      }
      pushToast({
        title: `Clock Advanced to ${clockNow}`,
        description: 'Check Business Mail, Files, and Finance.',
        tone: 'info',
      });
    }
  }

  function handleSubmitShift() {
    const ok = submitActiveSession(user);
    if (ok) {
      notify({
        title: 'Business Shift Submitted',
        message: 'Deliverables and spreadsheet models saved for evaluation.',
        tone: 'success',
      });
      pushToast({
        title: 'Shift Submitted',
        description: 'Return to Student Portal to review history.',
        tone: 'success',
      });
    } else {
      const err = useSimulationStore.getState().errorMessage;
      pushToast({
        title: 'Cannot Submit Yet',
        description:
          err ?? 'Complete all required assignments before closing shift.',
        tone: 'warning',
      });
    }
  }

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Operations Tasks & Deadlines (09:00–17:00)
          </h3>
          <p className="text-xs text-slate-500 tabular-nums">
            {completedCount} of {activeState.tasks.length} completed · Clock{' '}
            {ClockService.formatClockDisplay(activeState.simulatedCurrentTime)}
          </p>
        </div>

        {!isSubmitted && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={isPaused}
              onClick={() => handleAdvance(15)}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>+15m</span>
            </Button>
            {nextMilestone !== undefined && (
              <Button
                size="sm"
                variant="outline"
                disabled={isPaused}
                onClick={() => handleAdvance(nextMilestone - elapsedMinutes)}
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Next Shift Event</span>
              </Button>
            )}
            <Button
              size="sm"
              variant="primary"
              disabled={isPaused || completedCount < activeState.tasks.length}
              onClick={handleSubmitShift}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Submit Final Shift</span>
            </Button>
          </div>
        )}
      </div>

      <Progress
        label={`Shift Task Completion (${completedCount}/${activeState.tasks.length})`}
        value={completedCount}
        max={activeState.tasks.length}
        tone={completedCount === activeState.tasks.length ? 'success' : 'primary'}
      />

      {isPaused && (
        <Alert tone="warning" title="Simulation Paused">
          Resume the simulation from the workspace header bar to advance the shift clock or submit deliverables.
        </Alert>
      )}

      {isSubmitted && (
        <Alert tone="success" title="Shift Deliverables Submitted">
          Your Business WORKSIM shift is submitted for instructor evaluation.
        </Alert>
      )}

      <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
        {activeState.tasks.map((task) => {
          const overdue =
            task.status !== EngineTaskStatus.Completed &&
            ClockService.isOverdue(task.dueAt, activeState.simulatedCurrentTime);

          return (
            <div
              key={task.id}
              className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  {task.status === EngineTaskStatus.Completed && (
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <p className="text-xs font-bold text-slate-900">
                    {task.title}
                  </p>
                </div>
                <p className="text-xs text-slate-600">{task.description}</p>
                <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                  Assigned by {task.assignedBy} · Due{' '}
                  {ClockService.formatClockDisplay(task.dueAt)}
                  {overdue ? ' · OVERDUE' : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Badge tone={priorityTone(task.priority)}>{task.priority}</Badge>
                <Badge tone={statusTone(task.status)}>
                  {task.status.replace('_', ' ')}
                </Badge>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
