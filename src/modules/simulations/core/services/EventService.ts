import { DomainValidationError } from '@/src/utils/errors';
import {
  EngineSimulationState,
  EngineTaskStatus,
  RecordedStudentDecision,
  Scenario,
  ScenarioEvent,
  SimulationEvidenceRecord,
  SimulationHistoryEntry,
} from '../types';
import { ClockService } from './ClockService';
import { TaskService } from './TaskService';

function createHistoryId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Evaluates declarative triggers, branching rules, consequences, and evidence generation
 * independently of React UI components.
 */
export const EventService = {
  /**
   * Evaluates untriggered scenario events against current simulation state (on_start, time, task_completed, action_selected, app_action).
   */
  evaluateTriggeredEvents(
    state: EngineSimulationState,
    scenario: Scenario,
    context?: {
      readonly appAction?: { readonly appId: string; readonly actionKey: string };
      readonly realTimestamp?: string;
    },
  ): EngineSimulationState {
    const realTimestamp = context?.realTimestamp ?? new Date().toISOString();
    const elapsedMinutes = ClockService.getElapsedMinutes(
      state.simulatedStartTime,
      state.simulatedCurrentTime,
    );
    const completedTaskIds = new Set(
      state.tasks
        .filter((t) => t.status === EngineTaskStatus.Completed)
        .map((t) => t.id),
    );
    const selectedPairs = new Set(
      state.decisions.map((d) => `${d.eventId}::${d.actionId}`),
    );
    const triggeredSet = new Set(state.triggeredEventIds);
    const activeSet = new Set(state.activeEventIds);
    const newHistory: SimulationHistoryEntry[] = [];

    for (const event of scenario.events) {
      if (triggeredSet.has(event.id)) {
        continue;
      }

      let shouldTrigger = false;
      switch (event.trigger.type) {
        case 'on_start':
          shouldTrigger = true;
          break;
        case 'time':
          shouldTrigger = elapsedMinutes >= event.trigger.atMinutesFromStart;
          break;
        case 'task_completed':
          shouldTrigger = completedTaskIds.has(event.trigger.taskId);
          break;
        case 'action_selected':
          shouldTrigger = selectedPairs.has(
            `${event.trigger.eventId}::${event.trigger.actionId}`,
          );
          break;
        case 'app_action':
          shouldTrigger =
            context?.appAction?.appId === event.trigger.appId &&
            context?.appAction?.actionKey === event.trigger.actionKey;
          break;
      }

      if (shouldTrigger) {
        triggeredSet.add(event.id);
        activeSet.add(event.id);
        newHistory.push({
          id: createHistoryId('hist-evt'),
          kind: 'event',
          summary: `Event triggered: ${event.title}`,
          simulatedTimestamp: state.simulatedCurrentTime,
          realTimestamp,
        });
      }
    }

    if (newHistory.length === 0) {
      return state;
    }

    return {
      ...state,
      triggeredEventIds: Array.from(triggeredSet),
      activeEventIds: Array.from(activeSet),
      history: [...state.history, ...newHistory],
      updatedAt: realTimestamp,
    };
  },

  /**
   * Resolves a student's selected action inside an active ScenarioEvent:
   * records decision, applies consequence, updates tasks & rubric points,
   * captures evidence, evaluates branching nextEventRules, and re-evaluates triggers.
   */
  applyStudentAction(
    state: EngineSimulationState,
    scenario: Scenario,
    params: {
      readonly eventId: string;
      readonly actionId: string;
      readonly rationale?: string;
      readonly realTimestamp?: string;
    },
  ): EngineSimulationState {
    const realTimestamp = params.realTimestamp ?? new Date().toISOString();

    if (!state.activeEventIds.includes(params.eventId)) {
      throw new DomainValidationError(
        'Selected event is not currently active in this simulation.',
      );
    }

    const event: ScenarioEvent | undefined = scenario.events.find(
      (item) => item.id === params.eventId,
    );
    if (!event) {
      throw new DomainValidationError('Scenario event definition not found.');
    }

    const action = event.availableActions.find(
      (item) => item.id === params.actionId,
    );
    if (!action) {
      throw new DomainValidationError('Selected action is not valid for this event.');
    }

    if (action.requiresRationale && !params.rationale?.trim()) {
      throw new DomainValidationError(
        'Please provide a brief rationale for this workplace decision.',
      );
    }

    const consequence = event.consequences.find(
      (item) => item.actionId === params.actionId,
    );
    if (!consequence) {
      throw new DomainValidationError(
        'No deterministic consequence defined for the selected action.',
      );
    }

    const decisionRecord: RecordedStudentDecision = {
      eventId: event.id,
      actionId: action.id,
      rationale: params.rationale?.trim() || undefined,
      consequenceSummary: consequence.summary,
      simulatedTimestamp: state.simulatedCurrentTime,
    };

    const evidenceRecord: SimulationEvidenceRecord = {
      id: createHistoryId('ev'),
      sessionId: state.sessionId,
      studentId: state.studentId,
      sourceEventId: event.id,
      sourceTaskId: consequence.completeTaskIds?.[0],
      artifactType: consequence.evidenceType,
      summary: params.rationale?.trim()
        ? `${consequence.evidenceSummary} Rationale: ${params.rationale.trim()}`
        : consequence.evidenceSummary,
      simulatedTimestamp: state.simulatedCurrentTime,
      createdAt: realTimestamp,
    };

    const taskResult = TaskService.applyTaskTransitions(state.tasks, {
      activateTaskIds: consequence.activateTaskIds,
      completeTaskIds: consequence.completeTaskIds,
      simulatedTimestamp: state.simulatedCurrentTime,
      realTimestamp,
    });

    // Update rubric criteria scores deterministically capped at rubric maxPoints.
    const nextCriteriaScores: Record<string, number> = {
      ...state.criteriaScores,
    };
    for (const criterionId of consequence.criteriaIds) {
      const criterion = scenario.assessmentRubric.find(
        (c) => c.id === criterionId,
      );
      const currentScore = nextCriteriaScores[criterionId] ?? 0;
      const cap = criterion ? criterion.maxPoints : currentScore + consequence.pointsAwarded;
      nextCriteriaScores[criterionId] = Math.min(
        cap,
        currentScore + consequence.pointsAwarded,
      );
    }

    const completedTaskIdsSet = new Set(
      taskResult.tasks
        .filter((t) => t.status === EngineTaskStatus.Completed)
        .map((t) => t.id),
    );

    const triggeredSet = new Set(state.triggeredEventIds);
    const activeSet = new Set(
      state.activeEventIds.filter((id) => id !== event.id),
    );
    const resolvedSet = new Set([...state.resolvedEventIds, event.id]);

    const actionHistory: SimulationHistoryEntry[] = [
      {
        id: createHistoryId('hist-act'),
        kind: 'action',
        summary: `Decision "${action.label}" in ${event.title}`,
        simulatedTimestamp: state.simulatedCurrentTime,
        realTimestamp,
      },
      {
        id: createHistoryId('hist-ev'),
        kind: 'evidence',
        summary: evidenceRecord.summary,
        simulatedTimestamp: state.simulatedCurrentTime,
        realTimestamp,
      },
      ...taskResult.historyEntries,
    ];

    // Evaluate branching nextEventRules
    for (const rule of event.nextEventRules) {
      if (rule.whenActionId !== action.id) continue;
      if (
        rule.requiredCompletedTaskId &&
        !completedTaskIdsSet.has(rule.requiredCompletedTaskId)
      ) {
        continue;
      }
      if (!triggeredSet.has(rule.targetEventId)) {
        const targetEvt = scenario.events.find(
          (candidate) => candidate.id === rule.targetEventId,
        );
        if (targetEvt) {
          triggeredSet.add(rule.targetEventId);
          activeSet.add(rule.targetEventId);
          actionHistory.push({
            id: createHistoryId('hist-branch'),
            kind: 'event',
            summary: `Branched event triggered: ${targetEvt.title}`,
            simulatedTimestamp: state.simulatedCurrentTime,
            realTimestamp,
          });
        }
      }
    }

    const intermediateState: EngineSimulationState = {
      ...state,
      tasks: taskResult.tasks,
      triggeredEventIds: Array.from(triggeredSet),
      activeEventIds: Array.from(activeSet),
      resolvedEventIds: Array.from(resolvedSet),
      decisions: [...state.decisions, decisionRecord],
      evidence: [...state.evidence, evidenceRecord],
      criteriaScores: nextCriteriaScores,
      history: [...state.history, ...actionHistory],
      updatedAt: realTimestamp,
    };

    // Re-evaluate downstream task_completed / action_selected triggers.
    return EventService.evaluateTriggeredEvents(intermediateState, scenario, {
      realTimestamp,
    });
  },
} as const;
