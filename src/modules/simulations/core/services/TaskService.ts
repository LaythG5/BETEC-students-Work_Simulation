import {
  EngineTaskStatus,
  Scenario,
  SimulationHistoryEntry,
  SimulationTaskState,
} from '../types';
import { ClockService } from './ClockService';

/**
 * Pure domain service managing simulation task initialization, transitions, and completion checks.
 */
export const TaskService = {
  /**
   * Builds initial runtime task records from a validated Scenario definition.
   */
  initializeTasksFromScenario(scenario: Scenario): readonly SimulationTaskState[] {
    return scenario.initialTasks.map((def) => ({
      id: def.id,
      title: def.title,
      description: def.description,
      status: def.startActive
        ? EngineTaskStatus.InProgress
        : EngineTaskStatus.Pending,
      priority: def.priority,
      assignedBy: def.assignedBy,
      dueAt: ClockService.addMinutes(
        scenario.simulatedStartTime,
        def.dueMinutesFromStart,
      ),
      evidenceRequirements: [...def.evidenceRequirements],
      completionActionIds: [...(def.completionActionIds ?? [])],
      maxPoints: def.maxPoints,
    }));
  },

  /**
   * Transitions specific task IDs to Completed and records deterministic task history entries.
   */
  applyTaskTransitions(
    tasks: readonly SimulationTaskState[],
    options: {
      readonly activateTaskIds?: readonly string[];
      readonly completeTaskIds?: readonly string[];
      readonly simulatedTimestamp: string;
      readonly realTimestamp: string;
    },
  ): {
    readonly tasks: readonly SimulationTaskState[];
    readonly completedTaskIds: readonly string[];
    readonly historyEntries: readonly SimulationHistoryEntry[];
  } {
    const activateSet = new Set(options.activateTaskIds ?? []);
    const completeSet = new Set(options.completeTaskIds ?? []);
    const newlyCompleted: string[] = [];
    const historyEntries: SimulationHistoryEntry[] = [];

    const nextTasks = tasks.map((task) => {
      if (completeSet.has(task.id) && task.status !== EngineTaskStatus.Completed) {
        newlyCompleted.push(task.id);
        historyEntries.push({
          id: `hist-tsk-${task.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'task',
          summary: `Task completed: ${task.title}`,
          simulatedTimestamp: options.simulatedTimestamp,
          realTimestamp: options.realTimestamp,
        });
        return {
          ...task,
          status: EngineTaskStatus.Completed,
          completedAt: options.simulatedTimestamp,
        };
      }

      if (activateSet.has(task.id) && task.status === EngineTaskStatus.Pending) {
        historyEntries.push({
          id: `hist-tsk-act-${task.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'task',
          summary: `Task activated: ${task.title}`,
          simulatedTimestamp: options.simulatedTimestamp,
          realTimestamp: options.realTimestamp,
        });
        return {
          ...task,
          status: EngineTaskStatus.InProgress,
        };
      }

      return task;
    });

    return {
      tasks: nextTasks,
      completedTaskIds: newlyCompleted,
      historyEntries,
    };
  },

  /**
   * Evaluates whether a scenario's completion conditions (required tasks + evidence count) are met.
   */
  areCompletionConditionsMet(
    scenario: Scenario,
    tasks: readonly SimulationTaskState[],
    evidenceCount: number,
  ): boolean {
    const completedIds = new Set(
      tasks
        .filter((t) => t.status === EngineTaskStatus.Completed)
        .map((t) => t.id),
    );
    const allTasksDone = scenario.completionConditions.requiredTaskIds.every(
      (id) => completedIds.has(id),
    );
    return (
      allTasksDone &&
      evidenceCount >= scenario.completionConditions.minimumEvidenceCount
    );
  },
} as const;
