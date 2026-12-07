import { create } from 'zustand';
import { SimulationTrack, User } from '@/src/types';
import { scenarioService } from './services/ScenarioService';
import { simulationService } from './services/SimulationService';
import { EngineSimulationState, Scenario } from './types';

/**
 * Reactive simulation engine bridge connecting domain services to workspace views.
 */
export interface SimulationStoreState {
  readonly activeState: EngineSimulationState | null;
  readonly activeScenario: Scenario | null;
  readonly errorMessage: string | null;
  startNewSession: (
    actor: User | null,
    studentId: string,
    track: SimulationTrack,
  ) => EngineSimulationState | null;
  loadSession: (actor: User | null, sessionId: string) => boolean;
  pauseActiveSession: (actor: User | null) => boolean;
  resumeActiveSession: (actor: User | null) => boolean;
  advanceClockMinutes: (actor: User | null, minutes: number) => boolean;
  submitEventAction: (
    actor: User | null,
    eventId: string,
    actionId: string,
    rationale?: string,
  ) => boolean;
  recordWorkspaceAction: (
    actor: User | null,
    params: {
      readonly appId: string;
      readonly actionKey: string;
      readonly artifactType: 'document' | 'message' | 'decision' | 'log';
      readonly summary: string;
      readonly sourceTaskId?: string;
      readonly completeTaskIds?: readonly string[];
      readonly activateTaskIds?: readonly string[];
      readonly criteriaPoints?: Readonly<Record<string, number>>;
    },
  ) => EngineSimulationState | null;
  submitActiveSession: (actor: User | null) => boolean;
  clearActiveSession: () => void;
  clearError: () => void;
}

/**
 * Zustand store delegating simulation lifecycle, clock, and event actions to SimulationService.
 */
export const useSimulationStore = create<SimulationStoreState>((set, get) => ({
  activeState: null,
  activeScenario: null,
  errorMessage: null,

  startNewSession: (actor, studentId, track) => {
    try {
      const created = simulationService.startSimulation(actor, {
        studentId,
        track,
      });
      const scenario = scenarioService.getScenarioById(created.scenarioId);
      set({
        activeState: created,
        activeScenario: scenario,
        errorMessage: null,
      });
      return created;
    } catch (err) {
      set({
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Unable to initialize simulation session.',
      });
      return null;
    }
  },

  loadSession: (actor, sessionId) => {
    try {
      const loaded = simulationService.getSession(actor, sessionId);
      const scenario = scenarioService.getScenarioById(loaded.scenarioId);
      set({
        activeState: loaded,
        activeScenario: scenario,
        errorMessage: null,
      });
      return true;
    } catch (err) {
      set({
        activeState: null,
        activeScenario: null,
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Unable to restore simulation session.',
      });
      return false;
    }
  },

  pauseActiveSession: (actor) => {
    const current = get().activeState;
    if (!current) return false;
    try {
      const updated = simulationService.pauseSimulation(actor, current.sessionId);
      set({ activeState: updated, errorMessage: null });
      return true;
    } catch (err) {
      set({
        errorMessage:
          err instanceof Error ? err.message : 'Unable to pause simulation.',
      });
      return false;
    }
  },

  resumeActiveSession: (actor) => {
    const current = get().activeState;
    if (!current) return false;
    try {
      const updated = simulationService.resumeSimulation(
        actor,
        current.sessionId,
      );
      set({ activeState: updated, errorMessage: null });
      return true;
    } catch (err) {
      set({
        errorMessage:
          err instanceof Error ? err.message : 'Unable to resume simulation.',
      });
      return false;
    }
  },

  advanceClockMinutes: (actor, minutes) => {
    const current = get().activeState;
    if (!current) return false;
    try {
      const updated = simulationService.advanceClock(
        actor,
        current.sessionId,
        minutes,
      );
      set({ activeState: updated, errorMessage: null });
      return true;
    } catch (err) {
      set({
        errorMessage:
          err instanceof Error ? err.message : 'Unable to advance clock.',
      });
      return false;
    }
  },

  submitEventAction: (actor, eventId, actionId, rationale) => {
    const current = get().activeState;
    if (!current) return false;
    try {
      const updated = simulationService.submitEventAction(actor, {
        sessionId: current.sessionId,
        eventId,
        actionId,
        rationale,
      });
      set({ activeState: updated, errorMessage: null });
      return true;
    } catch (err) {
      set({
        errorMessage:
          err instanceof Error ? err.message : 'Unable to submit action.',
      });
      return false;
    }
  },

  recordWorkspaceAction: (actor, params) => {
    const current = get().activeState;
    if (!current) return null;
    try {
      const updated = simulationService.recordWorkspaceAction(actor, {
        ...params,
        sessionId: current.sessionId,
      });
      set({ activeState: updated, errorMessage: null });
      return updated;
    } catch (err) {
      set({
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Unable to record workplace action.',
      });
      return null;
    }
  },

  submitActiveSession: (actor) => {
    const current = get().activeState;
    if (!current) return false;
    try {
      const updated = simulationService.submitSession(actor, current.sessionId);
      set({ activeState: updated, errorMessage: null });
      return true;
    } catch (err) {
      set({
        errorMessage:
          err instanceof Error ? err.message : 'Unable to submit simulation.',
      });
      return false;
    }
  },

  clearActiveSession: () => {
    set({
      activeState: null,
      activeScenario: null,
      errorMessage: null,
    });
  },

  clearError: () => {
    set({ errorMessage: null });
  },
}));
