import {
  AuthService,
  assertCanAccessStudentRecord,
  assertHasRole,
  authService as defaultAuthService,
} from '@/src/modules/auth';
import { SimulationStatus, SimulationTrack, User, UserRole } from '@/src/types';
import { DomainValidationError } from '@/src/utils/errors';
import { EngineSimulationState, EngineTaskStatus } from '../types';
import { ClockService } from './ClockService';
import { EventService } from './EventService';
import { ScenarioService, scenarioService as defaultScenarioService } from './ScenarioService';
import {
  SimulationRepository,
  simulationRepository as defaultRepository,
} from './SimulationRepository';
import { TaskService } from './TaskService';

function createSessionId(track: SimulationTrack): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sim-${track}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `sim-${track}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Central orchestrator for the shared WORKSIM simulation engine.
 * Coordinates scenario loading, lifecycle transitions, clock progression, task/event updates,
 * persistence, and strict ownership authorization.
 */
export class SimulationService {
  private readonly repository: SimulationRepository;
  private readonly scenarios: ScenarioService;
  private readonly auth: AuthService;

  constructor(
    repository: SimulationRepository = defaultRepository,
    scenarios: ScenarioService = defaultScenarioService,
    auth: AuthService = defaultAuthService,
  ) {
    this.repository = repository;
    this.scenarios = scenarios;
    this.auth = auth;
  }

  /**
   * Creates and initializes a new simulation session for an authorized student.
   * Respects class track assignment restrictions before starting.
   */
  public startSimulation(
    actor: User | null,
    params: {
      readonly studentId: string;
      readonly track: SimulationTrack;
      readonly scenarioId?: string;
    },
  ): EngineSimulationState {
    assertHasRole(actor, [UserRole.Student, UserRole.Admin]);
    const studentProfiles = this.auth.getStudentProfiles();
    const teacherProfiles = this.auth.getTeacherProfiles();
    const classGroups = this.auth.getClassGroups();

    assertCanAccessStudentRecord(actor, params.studentId, {
      classGroups,
      studentProfiles,
      teacherProfiles,
    });

    const profile = studentProfiles.find((p) => p.userId === params.studentId);
    if (!profile) {
      throw new DomainValidationError('Student profile not found.');
    }

    const classGroup = classGroups.find((c) => c.id === profile.classGroupId);
    if (!classGroup || !classGroup.assignedTracks.includes(params.track)) {
      throw new DomainValidationError(
        'This simulation track is not currently assigned to your class.',
      );
    }
    if (
      classGroup.allowStudentTrackSelection === false &&
      !profile.enrolledTracks.includes(params.track)
    ) {
      throw new DomainValidationError(
        'Track selection is managed by your instructor and this track is not assigned to your profile.',
      );
    }

    const scenario = params.scenarioId
      ? this.scenarios.getScenarioById(params.scenarioId)
      : this.scenarios.getDefaultScenarioForTrack(params.track);

    if (scenario.track !== params.track) {
      throw new DomainValidationError(
        'Scenario track does not match the selected simulation track.',
      );
    }

    const nowIso = new Date().toISOString();
    const initialTasks = TaskService.initializeTasksFromScenario(scenario);

    const readyState: EngineSimulationState = {
      sessionId: createSessionId(params.track),
      scenarioId: scenario.id,
      studentId: params.studentId,
      classGroupId: profile.classGroupId,
      track: params.track,
      scenarioTitle: scenario.title,
      companyName: scenario.company,
      roleTitle: scenario.role,
      managerName: scenario.manager,
      status: SimulationStatus.InProgress,
      simulatedStartTime: scenario.simulatedStartTime,
      simulatedEndTime: scenario.simulatedEndTime,
      simulatedCurrentTime: scenario.simulatedStartTime,
      tasks: initialTasks,
      triggeredEventIds: [],
      activeEventIds: [],
      resolvedEventIds: [],
      decisions: [],
      evidence: [],
      criteriaScores: {},
      history: [
        {
          id: `hist-start-${Date.now()}`,
          kind: 'lifecycle',
          summary: `Simulation started: ${scenario.title}`,
          simulatedTimestamp: scenario.simulatedStartTime,
          realTimestamp: nowIso,
        },
      ],
      scoreReleased: false,
      startedAt: nowIso,
      updatedAt: nowIso,
    };

    const evaluated = EventService.evaluateTriggeredEvents(
      readyState,
      scenario,
      { realTimestamp: nowIso },
    );

    return this.repository.saveSession(evaluated);
  }

  /**
   * Loads an existing simulation session after verifying ownership/authorization and scenario validity.
   */
  public getSession(
    actor: User | null,
    sessionId: string,
  ): EngineSimulationState {
    assertHasRole(actor, [UserRole.Student, UserRole.Teacher, UserRole.Admin]);
    const loaded = this.repository.loadSessionById(sessionId);

    assertCanAccessStudentRecord(actor, loaded.studentId, {
      classGroups: this.auth.getClassGroups(),
      studentProfiles: this.auth.getStudentProfiles(),
      teacherProfiles: this.auth.getTeacherProfiles(),
    });

    // Ensure referenced scenario still passes validation.
    this.scenarios.getScenarioById(loaded.scenarioId);
    return loaded;
  }

  /**
   * Lists persisted simulation sessions for a student after authorization verification.
   */
  public listStudentSessions(
    actor: User | null,
    studentId: string,
  ): readonly EngineSimulationState[] {
    assertHasRole(actor, [UserRole.Student, UserRole.Teacher, UserRole.Admin]);
    assertCanAccessStudentRecord(actor, studentId, {
      classGroups: this.auth.getClassGroups(),
      studentProfiles: this.auth.getStudentProfiles(),
      teacherProfiles: this.auth.getTeacherProfiles(),
    });
    return this.repository.listSessionsForStudent(studentId);
  }

  /**
   * Pauses an in-progress simulation session.
   */
  public pauseSimulation(
    actor: User | null,
    sessionId: string,
  ): EngineSimulationState {
    const state = this.getSession(actor, sessionId);
    if (state.status !== SimulationStatus.InProgress) {
      throw new DomainValidationError(
        'Only an in-progress simulation can be paused.',
      );
    }

    const nowIso = new Date().toISOString();
    return this.repository.saveSession({
      ...state,
      status: SimulationStatus.Paused,
      updatedAt: nowIso,
      history: [
        ...state.history,
        {
          id: `hist-pause-${Date.now()}`,
          kind: 'lifecycle',
          summary: 'Simulation paused by participant.',
          simulatedTimestamp: state.simulatedCurrentTime,
          realTimestamp: nowIso,
        },
      ],
    });
  }

  /**
   * Resumes a paused simulation session.
   */
  public resumeSimulation(
    actor: User | null,
    sessionId: string,
  ): EngineSimulationState {
    const state = this.getSession(actor, sessionId);
    if (state.status !== SimulationStatus.Paused) {
      throw new DomainValidationError(
        'Only a paused simulation can be resumed.',
      );
    }

    const nowIso = new Date().toISOString();
    return this.repository.saveSession({
      ...state,
      status: SimulationStatus.InProgress,
      updatedAt: nowIso,
      history: [
        ...state.history,
        {
          id: `hist-resume-${Date.now()}`,
          kind: 'lifecycle',
          summary: 'Simulation resumed by participant.',
          simulatedTimestamp: state.simulatedCurrentTime,
          realTimestamp: nowIso,
        },
      ],
    });
  }

  /**
   * Advances the simulation clock by N simulated minutes and triggers any due time-based events.
   */
  public advanceClock(
    actor: User | null,
    sessionId: string,
    minutesToAdvance: number,
  ): EngineSimulationState {
    const state = this.getSession(actor, sessionId);
    if (state.status !== SimulationStatus.InProgress) {
      throw new DomainValidationError(
        'Simulation clock cannot advance while paused or completed.',
      );
    }

    const scenario = this.scenarios.getScenarioById(state.scenarioId);
    const nowIso = new Date().toISOString();
    const { nextTimeIso } = ClockService.advanceClock(
      state.simulatedCurrentTime,
      state.simulatedEndTime,
      minutesToAdvance,
    );

    const advancedState: EngineSimulationState = {
      ...state,
      simulatedCurrentTime: nextTimeIso,
      updatedAt: nowIso,
      history: [
        ...state.history,
        {
          id: `hist-clk-${Date.now()}`,
          kind: 'clock',
          summary: `Simulation clock advanced to ${ClockService.formatClockDisplay(nextTimeIso)}`,
          simulatedTimestamp: nextTimeIso,
          realTimestamp: nowIso,
        },
      ],
    };

    const evaluated = EventService.evaluateTriggeredEvents(
      advancedState,
      scenario,
      { realTimestamp: nowIso },
    );

    return this.repository.saveSession(evaluated);
  }

  /**
   * Submits a student action inside an active scenario event, updating tasks, evidence, and branching rules.
   */
  public submitEventAction(
    actor: User | null,
    params: {
      readonly sessionId: string;
      readonly eventId: string;
      readonly actionId: string;
      readonly rationale?: string;
    },
  ): EngineSimulationState {
    const state = this.getSession(actor, params.sessionId);
    if (state.status !== SimulationStatus.InProgress) {
      throw new DomainValidationError(
        'Actions can only be submitted while the simulation is in progress.',
      );
    }

    const scenario = this.scenarios.getScenarioById(state.scenarioId);
    const nowIso = new Date().toISOString();

    let nextState = EventService.applyStudentAction(state, scenario, {
      eventId: params.eventId,
      actionId: params.actionId,
      rationale: params.rationale,
      realTimestamp: nowIso,
    });

    if (
      TaskService.areCompletionConditionsMet(
        scenario,
        nextState.tasks,
        nextState.evidence.length,
      )
    ) {
      nextState = {
        ...nextState,
        status: SimulationStatus.Completed,
        completedAt: nowIso,
        updatedAt: nowIso,
        history: [
          ...nextState.history,
          {
            id: `hist-done-${Date.now()}`,
            kind: 'lifecycle',
            summary: 'All required simulation tasks and evidence completed.',
            simulatedTimestamp: nextState.simulatedCurrentTime,
            realTimestamp: nowIso,
          },
        ],
      };
    }

    return this.repository.saveSession(nextState);
  }

  /**
   * Triggers any scenario event listening for a specific registered application action.
   */
  public dispatchAppAction(
    actor: User | null,
    params: {
      readonly sessionId: string;
      readonly appId: string;
      readonly actionKey: string;
    },
  ): EngineSimulationState {
    const state = this.getSession(actor, params.sessionId);
    if (state.status !== SimulationStatus.InProgress) {
      return state;
    }
    const scenario = this.scenarios.getScenarioById(state.scenarioId);
    const nextState = EventService.evaluateTriggeredEvents(state, scenario, {
      appAction: { appId: params.appId, actionKey: params.actionKey },
      realTimestamp: new Date().toISOString(),
    });
    return this.repository.saveSession(nextState);
  }

  /**
   * Records a concrete workplace action or deliverable produced inside a registered
   * track application, generating evidence, updating task statuses, recording rubric points,
   * and evaluating downstream engine triggers.
   */
  public recordWorkspaceAction(
    actor: User | null,
    params: {
      readonly sessionId: string;
      readonly appId: string;
      readonly actionKey: string;
      readonly artifactType: 'document' | 'message' | 'decision' | 'log';
      readonly summary: string;
      readonly sourceTaskId?: string;
      readonly completeTaskIds?: readonly string[];
      readonly activateTaskIds?: readonly string[];
      readonly criteriaPoints?: Readonly<Record<string, number>>;
    },
  ): EngineSimulationState {
    const state = this.getSession(actor, params.sessionId);
    if (state.status !== SimulationStatus.InProgress) {
      throw new DomainValidationError(
        'Workspace actions can only be recorded while the simulation is in progress.',
      );
    }

    const scenario = this.scenarios.getScenarioById(state.scenarioId);
    const nowIso = new Date().toISOString();

    const taskResult = TaskService.applyTaskTransitions(state.tasks, {
      activateTaskIds: params.activateTaskIds,
      completeTaskIds: params.completeTaskIds,
      simulatedTimestamp: state.simulatedCurrentTime,
      realTimestamp: nowIso,
    });

    const nextCriteriaScores: Record<string, number> = {
      ...state.criteriaScores,
    };
    if (params.criteriaPoints) {
      for (const [criterionId, points] of Object.entries(params.criteriaPoints)) {
        const criterion = scenario.assessmentRubric.find(
          (c) => c.id === criterionId,
        );
        const currentScore = nextCriteriaScores[criterionId] ?? 0;
        const safePoints = Math.max(0, points);
        const cap = criterion ? criterion.maxPoints : currentScore + safePoints;
        nextCriteriaScores[criterionId] = Math.min(
          cap,
          currentScore + safePoints,
        );
      }
    }

    const evidenceId = `ev-app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const evidenceRecord = {
      id: evidenceId,
      sessionId: state.sessionId,
      studentId: state.studentId,
      sourceTaskId: params.sourceTaskId ?? params.completeTaskIds?.[0],
      artifactType: params.artifactType,
      summary: params.summary,
      simulatedTimestamp: state.simulatedCurrentTime,
      createdAt: nowIso,
    };

    const nextHistory = [
      ...state.history,
      {
        id: `hist-app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'evidence' as const,
        summary: params.summary,
        simulatedTimestamp: state.simulatedCurrentTime,
        realTimestamp: nowIso,
      },
      ...taskResult.historyEntries,
    ];

    let nextState: EngineSimulationState = {
      ...state,
      tasks: taskResult.tasks,
      evidence: [...state.evidence, evidenceRecord],
      criteriaScores: nextCriteriaScores,
      history: nextHistory,
      updatedAt: nowIso,
    };

    nextState = EventService.evaluateTriggeredEvents(nextState, scenario, {
      appAction: { appId: params.appId, actionKey: params.actionKey },
      realTimestamp: nowIso,
    });

    if (
      TaskService.areCompletionConditionsMet(
        scenario,
        nextState.tasks,
        nextState.evidence.length,
      )
    ) {
      nextState = {
        ...nextState,
        status: SimulationStatus.Completed,
        completedAt: nowIso,
        updatedAt: nowIso,
        history: [
          ...nextState.history,
          {
            id: `hist-done-${Date.now()}`,
            kind: 'lifecycle',
            summary: 'All required simulation tasks and evidence completed.',
            simulatedTimestamp: nextState.simulatedCurrentTime,
            realTimestamp: nowIso,
          },
        ],
      };
    }

    return this.repository.saveSession(nextState);
  }

  /**
   * Marks a completed (or ready-to-submit) simulation session as submitted.
   */
  public submitSession(
    actor: User | null,
    sessionId: string,
  ): EngineSimulationState {
    const state = this.getSession(actor, sessionId);
    if (
      state.status === SimulationStatus.Submitted ||
      state.status === SimulationStatus.Assessed
    ) {
      return state;
    }

    const nowIso = new Date().toISOString();
    const allTasksCompleted = state.tasks.every(
      (t) => t.status === EngineTaskStatus.Completed,
    );

    if (!allTasksCompleted && state.status !== SimulationStatus.Completed) {
      throw new DomainValidationError(
        'Complete all active scenario tasks before submitting the simulation.',
      );
    }

    return this.repository.saveSession({
      ...state,
      status: SimulationStatus.Submitted,
      completedAt: state.completedAt ?? nowIso,
      submittedAt: nowIso,
      updatedAt: nowIso,
      history: [
        ...state.history,
        {
          id: `hist-sub-${Date.now()}`,
          kind: 'lifecycle',
          summary: 'Simulation deliverables submitted for evaluation.',
          simulatedTimestamp: state.simulatedCurrentTime,
          realTimestamp: nowIso,
        },
      ],
    });
  }
}

/**
 * Default SimulationService singleton.
 */
export const simulationService = new SimulationService();
