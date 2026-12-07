import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
import { AuthService } from '@/src/modules/auth';
import { AssessmentReviewService } from '@/src/modules/assessment/assessmentService';
import { AssessmentReviewStatus } from '@/src/modules/assessment/types';
import { EvidenceService } from '@/src/modules/evidence';
import {
  SimulationRepository,
  SimulationService,
  ScenarioService,
  useSimulationStore,
} from '@/src/modules/simulations/core';
import { BUILT_IN_SCENARIOS } from '@/src/modules/simulations/core/scenarios';
import { useBusinessWorkspaceStore } from '@/src/modules/simulations/business/businessWorkspaceStore';
import { evaluateWorksheetCells } from '@/src/modules/simulations/business/formulaEngine';
import { useItWorkspaceStore } from '@/src/modules/simulations/it/itWorkspaceStore';
import {
  LocalStorageAdapter,
  MemoryStorageAdapter,
} from '@/src/services/storage/StorageAdapter';
import { SimulationStatus, SimulationTrack, User } from '@/src/types';
import { AuthorizationError, DomainValidationError } from '@/src/utils/errors';

function requireUser(user: User | null, label: string): User {
  if (!user) {
    throw new Error(`Expected demo user: ${label}`);
  }
  return user;
}

function createFullAuditHarness() {
  const storage = new LocalStorageAdapter();
  const auth = new AuthService(storage);
  const scenarios = new ScenarioService(BUILT_IN_SCENARIOS);
  const repository = new SimulationRepository(storage);
  const simService = new SimulationService(repository, scenarios, auth);
  const evidenceService = new EvidenceService(auth, repository, storage);
  const assessmentService = new AssessmentReviewService(
    auth,
    repository,
    evidenceService,
    storage,
  );
  return {
    storage,
    auth,
    scenarios,
    repository,
    simService,
    evidenceService,
    assessmentService,
  };
}

describe('WORKSIM Comprehensive Audit Regression Suite', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useSimulationStore.getState().clearActiveSession();
    useItWorkspaceStore.getState().resetWorkspace();
    useBusinessWorkspaceStore.getState().resetWorkspace();
  });

  it('enforces cross-student session isolation and blocks unauthorized teacher/student access', () => {
    const { auth, simService } = createFullAuditHarness();
    const maya = requireUser(auth.loginAsDemoUser('usr-student-1').user, 'maya');
    const marcus = requireUser(
      auth.loginAsDemoUser('usr-student-2').user,
      'marcus',
    );
    const profOkafor = requireUser(
      auth.loginAsDemoUser('usr-teacher-2').user,
      'profOkafor',
    ); // Assigned to cls-bus-310 only

    const mayaSession = simService.startSimulation(maya, {
      studentId: maya.id,
      track: SimulationTrack.IT,
    });

    expect(() => simService.getSession(marcus, mayaSession.sessionId)).toThrow(
      AuthorizationError,
    );
    expect(() => simService.listStudentSessions(marcus, maya.id)).toThrow(
      AuthorizationError,
    );
    expect(() =>
      simService.getSession(profOkafor, mayaSession.sessionId),
    ).toThrow(AuthorizationError);
  });

  it('rejects tampered or malformed workspace and engine LocalStorage payloads safely', () => {
    const memStorage = new MemoryStorageAdapter();
    memStorage.setItem(STORAGE_KEYS.SIMULATION_ENGINE_STATES, 'not-json');
    const repo = new SimulationRepository(memStorage);
    expect(repo.loadAllSessions()).toEqual({});

    window.localStorage.setItem(STORAGE_KEYS.IT_WORKSPACE_STATES, '{broken');
    const itWs = useItWorkspaceStore.getState().initForSession('sim-tampered-it');
    expect(itWs.sessionId).toBe('sim-tampered-it');
    expect(itWs.tickets.length).toBeGreaterThan(0);

    window.localStorage.setItem(
      STORAGE_KEYS.BUSINESS_WORKSPACE_STATES,
      JSON.stringify({ 'sim-tampered-bus': { badField: true } }),
    );
    const busWs = useBusinessWorkspaceStore
      .getState()
      .initForSession('sim-tampered-bus');
    expect(busWs.sessionId).toBe('sim-tampered-bus');
    expect(busWs.sheets.length).toBe(3);
  });

  it('blocks unsafe spreadsheet formulas, division by zero, and circular references without eval', () => {
    const evaluated = evaluateWorksheetCells({
      A1: { raw: '=eval("window.alert(1)")' },
      A2: { raw: '=window.alert(1)' },
      A3: { raw: '=10/0' },
      B1: { raw: '=B2+1' },
      B2: { raw: '=B1+1' },
      C1: { raw: '100' },
      C2: { raw: '200' },
      C3: { raw: '=SUM(C1:C2)' },
    });

    expect(evaluated['A1']?.error).toBe('#ERROR!');
    expect(evaluated['A2']?.error).toBe('#ERROR!');
    expect(evaluated['A3']?.error).toBe('#DIV/0!');
    expect(evaluated['B1']?.error).toBe('#REF!');
    expect(evaluated['B2']?.error).toBe('#REF!');
    expect(evaluated['C3']?.value).toBe(300);
  });

  it('locks IT and Business workspace store mutations when simulation is Paused, Completed, or Submitted', () => {
    const { auth, simService } = createFullAuditHarness();
    const maya = requireUser(auth.loginAsDemoUser('usr-student-1').user, 'maya');

    const itSession = simService.startSimulation(maya, {
      studentId: maya.id,
      track: SimulationTrack.IT,
    });
    const itWsStore = useItWorkspaceStore.getState();
    itWsStore.initForSession(itSession.sessionId);

    // Pause session -> workspace store must reject mutations
    simService.pauseSimulation(maya, itSession.sessionId);
    expect(
      useItWorkspaceStore
        .getState()
        .updateDeviceStatus('dev-acc-042', 'available'),
    ).toBeNull();
    expect(
      useItWorkspaceStore.getState().probeNetworkNode('net-sw-hr-02'),
    ).toBeNull();

    // Resume -> mutation succeeds
    simService.resumeSimulation(maya, itSession.sessionId);
    const updatedIt = useItWorkspaceStore
      .getState()
      .probeNetworkNode('net-sw-hr-02');
    expect(updatedIt?.probedNetworkNodeIds).toContain('net-sw-hr-02');

    // Business track lock check on Paused
    const busSession = simService.startSimulation(maya, {
      studentId: maya.id,
      track: SimulationTrack.Business,
    });
    useBusinessWorkspaceStore.getState().initForSession(busSession.sessionId);
    simService.pauseSimulation(maya, busSession.sessionId);
    expect(
      useBusinessWorkspaceStore
        .getState()
        .updateSpreadsheetCell('sheet-financials', 'B3', '99999'),
    ).toBeNull();
  });

  it('persists completed simulation state across store re-hydration and preserves original vs adjusted scores through release', () => {
    const { auth, simService, assessmentService } = createFullAuditHarness();
    const maya = requireUser(auth.loginAsDemoUser('usr-student-1').user, 'maya');
    const elena = requireUser(
      auth.loginAsDemoUser('usr-teacher-1').user,
      'elena',
    );

    const started = simService.startSimulation(maya, {
      studentId: maya.id,
      track: SimulationTrack.IT,
    });

    // Complete all IT tasks sequentially via workspace actions
    useItWorkspaceStore.getState().initForSession(started.sessionId);
    simService.recordWorkspaceAction(maya, {
      sessionId: started.sessionId,
      appId: 'app-it-mail',
      actionKey: 'mail:ahmad@nexatech.demo',
      artifactType: 'message',
      summary: 'Acknowledged shift onboarding.',
      completeTaskIds: ['tsk-it-onboarding'],
      criteriaPoints: { 'crit-it-comms': 10, 'crit-it-time': 10 },
    });
    simService.recordWorkspaceAction(maya, {
      sessionId: started.sessionId,
      appId: 'app-it-helpdesk',
      actionKey: 'resolve:IT-001',
      artifactType: 'decision',
      summary: 'Resolved IT-001 desktop power/display incident.',
      completeTaskIds: ['tsk-it-001'],
      criteriaPoints: { 'crit-it-tech': 15, 'crit-it-diag': 10 },
    });
    simService.recordWorkspaceAction(maya, {
      sessionId: started.sessionId,
      appId: 'app-it-helpdesk',
      actionKey: 'group:IT-002',
      artifactType: 'decision',
      summary: 'Grouped HR tickets under IT-002 and escalated switch NX-SW-HR-02.',
      completeTaskIds: ['tsk-it-002'],
      criteriaPoints: { 'crit-it-diag': 10, 'crit-it-judg': 5 },
    });
    simService.recordWorkspaceAction(maya, {
      sessionId: started.sessionId,
      appId: 'app-it-helpdesk',
      actionKey: 'resolve:IT-003',
      artifactType: 'decision',
      summary: 'Enforced Software Approval Policy on IT-003.',
      completeTaskIds: ['tsk-it-003'],
      criteriaPoints: { 'crit-it-judg': 5 },
    });
    const completed = simService.recordWorkspaceAction(maya, {
      sessionId: started.sessionId,
      appId: 'app-it-helpdesk',
      actionKey: 'submit:shift-report',
      artifactType: 'document',
      summary: 'Submitted 15:00 Shift Report.',
      completeTaskIds: ['tsk-it-shift-report'],
      criteriaPoints: { 'crit-it-docs': 10 },
    });

    expect(completed.status).toBe(SimulationStatus.Completed);

    // Completed status must block further workspace mutations
    expect(
      useItWorkspaceStore.getState().markKbArticleRead('kb-software-policy'),
    ).toBeNull();

    // Submit shift cleanly
    const submitted = simService.submitSession(maya, started.sessionId);
    expect(submitted.status).toBe(SimulationStatus.Submitted);

    // Simulate page refresh / store re-hydration
    useSimulationStore.getState().clearActiveSession();
    const loadedOk = useSimulationStore
      .getState()
      .loadSession(maya, started.sessionId);
    expect(loadedOk).toBe(true);
    expect(useSimulationStore.getState().activeState?.status).toBe(
      SimulationStatus.Submitted,
    );

    // Student cannot view pre-release numeric scores
    expect(
      assessmentService.getStudentTransparencyView(
        maya,
        maya.id,
        started.sessionId,
      ),
    ).toBeNull();

    // Teacher reviews, inspects evidence, adjusts with mandatory reason, and releases
    assessmentService.beginReview(elena, started.sessionId);
    expect(() =>
      assessmentService.adjustCompetencyScore(elena, {
        sessionId: started.sessionId,
        competencyId: 'crit-it-tech',
        revisedScore: 22,
        reason: 'Evidence inspection confirmed thorough diagnostics.',
        supportingExplanation:
          'Student verified hardware and escalated cleanly with switch findings.',
      }),
    ).toThrow(DomainValidationError); // Must inspect evidence first!

    assessmentService.markEvidenceInspected(elena, started.sessionId);
    const baseline = assessmentService.getOrComputeAssessmentForSession(
      elena,
      started.sessionId,
    );
    expect(baseline).not.toBeNull();
    const originalTotal = baseline!.originalTotalScore;

    const firstComp = baseline!.competencies[0]!;
    const revisedCompScore = Math.max(
      0,
      firstComp.originalScore >= firstComp.maxPoints
        ? firstComp.originalScore - 1
        : firstComp.originalScore + 2,
    );
    const delta = revisedCompScore - firstComp.originalScore;

    const adjusted = assessmentService.adjustCompetencyScore(elena, {
      sessionId: started.sessionId,
      competencyId: firstComp.competencyId,
      revisedScore: revisedCompScore,
      reason: 'Thorough diagnostic verification recorded.',
      supportingExplanation:
        'Evidence log confirms structured hardware checks and escalation notes.',
    });

    expect(adjusted.reviewStatus).toBe(AssessmentReviewStatus.ADJUSTED);
    expect(adjusted.originalTotalScore).toBe(originalTotal);
    expect(adjusted.effectiveTotalScore).toBe(originalTotal + delta);

    assessmentService.saveFeedback(elena, {
      sessionId: started.sessionId,
      generalFeedback: 'Solid IT triage workflow and clear shift handoff.',
      strengths: ['Structured diagnostics'],
      improvementRecommendations: ['Include cable lock preventative check'],
    });
    assessmentService.releaseAssessmentToStudent(elena, started.sessionId);

    const auditTrail = assessmentService.getAuditLogForSession(
      elena,
      started.sessionId,
    );
    expect(auditTrail.some((e) => e.action === 'SCORE_ADJUSTED')).toBe(true);
    expect(auditTrail.some((e) => e.action === 'ASSESSMENT_RELEASED')).toBe(
      true,
    );

    const studentReleased = assessmentService.getStudentTransparencyView(
      maya,
      maya.id,
      started.sessionId,
    );
    expect(studentReleased).not.toBeNull();
    expect(studentReleased?.originalTotalScore).toBe(originalTotal);
    expect(studentReleased?.finalTotalScore).toBe(originalTotal + delta);
    expect(studentReleased?.adjustments.length).toBe(1);
  });
});
