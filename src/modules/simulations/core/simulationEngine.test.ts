import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
import { AuthService } from '@/src/modules/auth';
import {
  EngineTaskStatus,
  Scenario,
  ScenarioService,
  SimulationRepository,
  SimulationService,
  TaskPriority,
} from '@/src/modules/simulations/core';
import { MemoryStorageAdapter } from '@/src/services/storage/StorageAdapter';
import { SimulationStatus, SimulationTrack } from '@/src/types';
import { DomainValidationError } from '@/src/utils/errors';

function buildCustomTestScenario(): Scenario {
  return {
    id: 'scenario-unit-test-01',
    title: 'Core Engine Verification Scenario',
    description: 'Minimal scenario verifying clock, task, action, and app triggers.',
    track: SimulationTrack.IT,
    role: 'Analyst',
    company: 'Northbridge Cloud Systems',
    manager: 'Hannah Sato',
    simulatedStartTime: '2026-11-01T09:00:00.000Z',
    simulatedEndTime: '2026-11-01T11:00:00.000Z',
    initialTasks: [
      {
        id: 'tsk-1',
        title: 'Initial Intake',
        description: 'Respond to start briefing',
        priority: TaskPriority.High,
        assignedBy: 'Hannah Sato',
        dueMinutesFromStart: 30,
        startActive: true,
        evidenceRequirements: ['Intake decision'],
        maxPoints: 50,
      },
      {
        id: 'tsk-2',
        title: 'Timed Check',
        description: 'Handle 30-minute timed alert',
        priority: TaskPriority.Urgent,
        assignedBy: 'System',
        dueMinutesFromStart: 60,
        startActive: false,
        evidenceRequirements: ['Alert response'],
        maxPoints: 50,
      },
    ],
    events: [
      {
        id: 'evt-start',
        title: 'Shift Start',
        sender: 'Hannah Sato',
        trigger: { type: 'on_start' },
        context: 'Choose intake option.',
        availableActions: [
          {
            id: 'act-intake',
            label: 'Complete Intake',
            description: 'Log intake triage',
          },
        ],
        consequences: [
          {
            actionId: 'act-intake',
            summary: 'Intake completed',
            completeTaskIds: ['tsk-1'],
            evidenceSummary: 'Logged intake triage',
            evidenceType: 'decision',
            criteriaIds: ['c-1'],
            pointsAwarded: 50,
          },
        ],
        evidenceRequirements: ['Intake decision'],
        assessmentCriteria: ['c-1'],
        nextEventRules: [
          {
            whenActionId: 'act-intake',
            targetEventId: 'evt-branch',
          },
        ],
      },
      {
        id: 'evt-branch',
        title: 'Branched Follow-Up',
        sender: 'Hannah Sato',
        trigger: {
          type: 'action_selected',
          eventId: 'evt-start',
          actionId: 'act-intake',
        },
        context: 'Acknowledge follow-up instruction.',
        availableActions: [
          {
            id: 'act-ack',
            label: 'Acknowledge',
            description: 'Confirm receipt',
          },
        ],
        consequences: [
          {
            actionId: 'act-ack',
            summary: 'Follow-up acknowledged',
            evidenceSummary: 'Acknowledged follow-up',
            evidenceType: 'message',
            criteriaIds: ['c-1'],
            pointsAwarded: 0,
          },
        ],
        evidenceRequirements: ['Ack note'],
        assessmentCriteria: ['c-1'],
        nextEventRules: [],
      },
      {
        id: 'evt-timed',
        title: '09:30 Timed Escalation',
        sender: 'Alert Monitor',
        trigger: { type: 'time', atMinutesFromStart: 30 },
        context: 'Respond to 30-minute alert.',
        availableActions: [
          {
            id: 'act-resolve',
            label: 'Resolve Alert',
            description: 'Close timed alert',
          },
        ],
        consequences: [
          {
            actionId: 'act-resolve',
            summary: 'Timed alert resolved',
            completeTaskIds: ['tsk-2'],
            evidenceSummary: 'Resolved 09:30 alert',
            evidenceType: 'log',
            criteriaIds: ['c-2'],
            pointsAwarded: 50,
          },
        ],
        evidenceRequirements: ['Alert response'],
        assessmentCriteria: ['c-2'],
        nextEventRules: [],
      },
    ],
    assessmentRubric: [
      {
        id: 'c-1',
        title: 'Intake',
        competencyCode: 'OPS-1',
        maxPoints: 50,
      },
      {
        id: 'c-2',
        title: 'Escalation',
        competencyCode: 'OPS-2',
        maxPoints: 50,
      },
    ],
    completionConditions: {
      requiredTaskIds: ['tsk-1', 'tsk-2'],
      minimumEvidenceCount: 2,
    },
  };
}

function createHarness() {
  const storage = new MemoryStorageAdapter();
  const auth = new AuthService(storage);
  const scenarios = new ScenarioService([buildCustomTestScenario()]);
  const repository = new SimulationRepository(storage);
  const service = new SimulationService(repository, scenarios, auth);
  const { user: student } = auth.loginAsDemoUser('usr-student-1');
  return { storage, auth, scenarios, repository, service, student };
}

describe('Shared Simulation Engine', () => {
  it('starts a simulation, triggers on_start event, pauses/resumes, and advances clock', () => {
    const { service, student } = createHarness();
    const started = service.startSimulation(student, {
      studentId: 'usr-student-1',
      track: SimulationTrack.IT,
      scenarioId: 'scenario-unit-test-01',
    });

    expect(started.status).toBe(SimulationStatus.InProgress);
    expect(started.activeEventIds).toContain('evt-start');
    expect(started.tasks).toHaveLength(2);

    const paused = service.pauseSimulation(student, started.sessionId);
    expect(paused.status).toBe(SimulationStatus.Paused);

    expect(() =>
      service.advanceClock(student, started.sessionId, 15),
    ).toThrow(DomainValidationError);

    const resumed = service.resumeSimulation(student, started.sessionId);
    expect(resumed.status).toBe(SimulationStatus.InProgress);

    const advanced = service.advanceClock(student, started.sessionId, 30);
    expect(advanced.simulatedCurrentTime).toBe('2026-11-01T09:30:00.000Z');
    // Time-based event evt-timed triggers at 30 minutes
    expect(advanced.activeEventIds).toContain('evt-timed');
  });

  it('triggers action-based branching events, completes tasks, saves, and restores state', () => {
    const { service, student } = createHarness();
    const started = service.startSimulation(student, {
      studentId: 'usr-student-1',
      track: SimulationTrack.IT,
      scenarioId: 'scenario-unit-test-01',
    });

    // Select action on evt-start -> completes tsk-1 and branches to evt-branch
    const afterIntake = service.submitEventAction(student, {
      sessionId: started.sessionId,
      eventId: 'evt-start',
      actionId: 'act-intake',
    });

    expect(
      afterIntake.tasks.find((t) => t.id === 'tsk-1')?.status,
    ).toBe(EngineTaskStatus.Completed);
    expect(afterIntake.activeEventIds).toContain('evt-branch');
    expect(afterIntake.evidence).toHaveLength(1);

    // Advance clock to trigger timed event, then resolve it to complete simulation
    service.advanceClock(student, started.sessionId, 30);
    const completed = service.submitEventAction(student, {
      sessionId: started.sessionId,
      eventId: 'evt-timed',
      actionId: 'act-resolve',
    });

    expect(completed.status).toBe(SimulationStatus.Completed);
    expect(completed.history.length).toBeGreaterThanOrEqual(5);

    // Restore persisted session independently
    const restored = service.getSession(student, started.sessionId);
    expect(restored.sessionId).toBe(started.sessionId);
    expect(restored.evidence).toHaveLength(2);
    expect(restored.status).toBe(SimulationStatus.Completed);

    const submitted = service.submitSession(student, started.sessionId);
    expect(submitted.status).toBe(SimulationStatus.Submitted);
  });

  it('rejects invalid scenario definitions and corrupted persisted session payloads', () => {
    const { storage, scenarios, repository, service, student } = createHarness();

    expect(() =>
      scenarios.registerScenario({
        id: 'broken-scenario',
        title: 'Invalid',
        // Missing required fields and invalid end time
      }),
    ).toThrow(DomainValidationError);

    // Corrupt persisted simulation state JSON
    storage.setItem(STORAGE_KEYS.SIMULATION_ENGINE_STATES, '{bad-json');
    expect(() => repository.loadSessionById('sim-1')).toThrow(
      DomainValidationError,
    );

    // Valid JSON but schema-invalid session payload
    storage.setItem(
      STORAGE_KEYS.SIMULATION_ENGINE_STATES,
      JSON.stringify({
        'sim-corrupt': { sessionId: 'sim-corrupt', status: 'invalid-status' },
      }),
    );
    expect(() => service.getSession(student, 'sim-corrupt')).toThrow(
      DomainValidationError,
    );
  });
});
