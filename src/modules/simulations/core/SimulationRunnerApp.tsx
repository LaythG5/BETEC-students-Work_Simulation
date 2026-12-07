import { useState } from 'react';
import { CheckCircle2, Clock, Send } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Progress,
  Tabs,
  Textarea,
  useToastStore,
} from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { formatSimulationStatus } from '@/src/utils/format';
import { ClockService } from './services/ClockService';
import { EngineTaskStatus } from './types';
import { useSimulationStore } from './useSimulationStore';

type RunnerTab = 'events' | 'tasks';

function taskStatusTone(status: EngineTaskStatus) {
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

/**
 * Generic simulation runner application registered dynamically into DesktopShell.
 * Renders declarative scenario tasks and active events from the shared engine without track-specific hardcoding.
 */
export function SimulationRunnerApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const activeScenario = useSimulationStore((state) => state.activeScenario);
  const errorMessage = useSimulationStore((state) => state.errorMessage);
  const submitEventAction = useSimulationStore(
    (state) => state.submitEventAction,
  );
  const advanceClockMinutes = useSimulationStore(
    (state) => state.advanceClockMinutes,
  );
  const submitActiveSession = useSimulationStore(
    (state) => state.submitActiveSession,
  );
  const clearError = useSimulationStore((state) => state.clearError);
  const pushToast = useToastStore((state) => state.pushToast);

  const [activeTab, setActiveTab] = useState<RunnerTab>('events');
  const [rationales, setRationales] = useState<Record<string, string>>({});

  if (!activeState || !activeScenario) {
    return (
      <div className="p-6">
        <EmptyState
          title="No active simulation loaded"
          description="Select or start a simulation session from the Student Portal."
        />
      </div>
    );
  }

  const completedCount = activeState.tasks.filter(
    (t) => t.status === EngineTaskStatus.Completed,
  ).length;
  const activeEvents = activeScenario.events.filter((evt) =>
    activeState.activeEventIds.includes(evt.id),
  );
  const isPaused = activeState.status === SimulationStatus.Paused;
  const isCompletedOrSubmitted =
    activeState.status === SimulationStatus.Completed ||
    activeState.status === SimulationStatus.Submitted ||
    activeState.status === SimulationStatus.Assessed;

  function handleActionClick(eventId: string, actionId: string) {
    const beforeTriggeredCount = activeState?.triggeredEventIds.length ?? 0;
    const ok = submitEventAction(user, eventId, actionId, rationales[eventId]);
    if (ok) {
      const updated = useSimulationStore.getState().activeState;
      const newTriggers =
        (updated?.triggeredEventIds.length ?? 0) - beforeTriggeredCount;
      notify({
        title: 'Workplace Action Recorded',
        message:
          newTriggers > 0
            ? 'Your decision updated tasks and triggered a follow-up event.'
            : 'Your decision and supporting evidence were saved.',
        tone: 'success',
      });
      pushToast({
        title: 'Decision Recorded',
        description: 'Task progress and evidence ledger updated.',
        tone: 'success',
      });
    }
  }

  function handleAdvanceShift() {
    const beforeCount = activeState?.activeEventIds.length ?? 0;
    const ok = advanceClockMinutes(user, 30);
    if (ok) {
      const updated = useSimulationStore.getState().activeState;
      if ((updated?.activeEventIds.length ?? 0) > beforeCount) {
        notify({
          title: 'Scheduled Workplace Event Arrived',
          message: 'New scenario update available in your Workplace Brief.',
          tone: 'warning',
        });
      }
    }
  }

  function handleSubmitDeliverables() {
    const ok = submitActiveSession(user);
    if (ok) {
      notify({
        title: 'Simulation Submitted',
        message: 'Your session deliverables have been submitted for review.',
        tone: 'success',
      });
      pushToast({
        title: 'Session Submitted',
        description: 'You can return to the Student Portal to view your history.',
        tone: 'success',
      });
    }
  }

  return (
    <div className="p-5 space-y-5">
      {/* Header Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            {activeState.companyName} · {activeState.roleTitle}
          </p>
          <h3 className="mt-1 text-base font-bold text-slate-900">
            {activeState.scenarioTitle}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Reporting to: {activeState.managerName}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            tone={
              activeState.status === SimulationStatus.Submitted
                ? 'success'
                : isPaused
                  ? 'warning'
                  : 'info'
            }
          >
            {formatSimulationStatus(activeState.status)}
          </Badge>
        </div>
      </div>

      {/* Progress & Shift Clock Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
        <Progress
          label={`Tasks Completed (${completedCount}/${activeState.tasks.length})`}
          value={completedCount}
          max={activeState.tasks.length}
          tone={completedCount === activeState.tasks.length ? 'success' : 'primary'}
        />
        <Progress
          label={`Shift Time (${ClockService.formatClockDisplay(activeState.simulatedCurrentTime)} / ${ClockService.formatClockDisplay(activeState.simulatedEndTime)})`}
          value={ClockService.getProgressPercent(
            activeState.simulatedStartTime,
            activeState.simulatedCurrentTime,
            activeState.simulatedEndTime,
          )}
        />
      </div>

      {errorMessage && (
        <Alert tone="error" title="Action Could Not Be Completed">
          <div className="flex items-center justify-between gap-3">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </Alert>
      )}

      {isPaused && (
        <Alert tone="warning" title="Simulation Paused">
          Resume the simulation from the workspace bar to advance the clock or
          submit decisions.
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          ariaLabel="Simulation sections"
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'events', label: 'Active Events', count: activeEvents.length },
            { id: 'tasks', label: 'Task Queue', count: activeState.tasks.length },
          ]}
        />

        <div className="flex items-center gap-2">
          {!isCompletedOrSubmitted && (
            <Button
              variant="outline"
              size="sm"
              disabled={isPaused}
              onClick={handleAdvanceShift}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Advance Shift (+30m)</span>
            </Button>
          )}
          {activeState.status === SimulationStatus.Completed && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleSubmitDeliverables}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Submit Simulation</span>
            </Button>
          )}
        </div>
      </div>

      {activeTab === 'events' && (
        <div className="space-y-4">
          {activeState.status === SimulationStatus.Submitted ? (
            <Alert tone="success" title="Deliverables Submitted">
              This simulation session is complete and submitted. Return to the
              Student Portal to review your submission history.
            </Alert>
          ) : activeEvents.length === 0 ? (
            <EmptyState
              title="No active workplace events right now"
              description={
                completedCount === activeState.tasks.length
                  ? 'All required tasks are complete. Use Submit Simulation above to finalize.'
                  : 'Use Advance Shift (+30m) above to progress the workplace clock and receive scheduled updates.'
              }
            />
          ) : (
            activeEvents.map((evt) => (
              <div
                key={evt.id}
                className="border border-slate-200 rounded-xl p-4 space-y-4 bg-white"
              >
                <div>
                  <p className="text-xs font-medium text-blue-700">
                    {evt.sender}
                  </p>
                  <h4 className="mt-1 text-sm font-bold text-slate-900">
                    {evt.title}
                  </h4>
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                    {evt.context}
                  </p>
                </div>

                {evt.availableActions.some((a) => a.requiresRationale) && (
                  <Textarea
                    label="Decision Rationale"
                    rows={2}
                    placeholder="Briefly document the reasoning behind your decision..."
                    value={rationales[evt.id] ?? ''}
                    onChange={(event) =>
                      setRationales((prev) => ({
                        ...prev,
                        [evt.id]: event.target.value,
                      }))
                    }
                  />
                )}

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Available Responses
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {evt.availableActions.map((action) => (
                      <button
                        key={action.id}
                        type="button"
                        disabled={isPaused}
                        onClick={() => handleActionClick(evt.id, action.id)}
                        className="text-left p-3 rounded-lg border border-slate-200 hover:border-blue-600 hover:bg-blue-50/40 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <p className="text-sm font-semibold text-slate-900">
                          {action.label}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {action.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'tasks' && (
        <div className="border border-slate-200 rounded-xl divide-y divide-slate-200">
          {activeState.tasks.map((task) => {
            const overdue =
              task.status !== EngineTaskStatus.Completed &&
              ClockService.isOverdue(task.dueAt, activeState.simulatedCurrentTime);

            return (
              <div
                key={task.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {task.status === EngineTaskStatus.Completed && (
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-700 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <p className="text-sm font-semibold text-slate-900">
                      {task.title}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {task.description}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                    Due: {ClockService.formatClockDisplay(task.dueAt)} · Priority:{' '}
                    {task.priority}
                    {overdue ? ' · Overdue' : ''}
                  </p>
                </div>
                <Badge tone={taskStatusTone(task.status)}>
                  {task.status.replace('_', ' ')}
                </Badge>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
