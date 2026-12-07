import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
import {
  AssessmentReviewService,
  AssessmentReviewStatus,
} from '@/src/modules/assessment';
import { AuthService } from '@/src/modules/auth/authService';
import { EvidenceService } from '@/src/modules/evidence';
import {
  EngineTaskStatus,
  SimulationRepository,
  SimulationService,
} from '@/src/modules/simulations/core';
import { getStudentPortalOverview } from '@/src/modules/students/studentService';
import {
  getTeacherFullPortalOverview,
  getTeacherStudentDetail,
  setClassTrackSelectionPolicy,
  toggleStudentTrackEnrollment,
  toggleTrackForAuthorizedClass,
} from '@/src/modules/teachers/teacherService';
import { MemoryStorageAdapter } from '@/src/services/storage/StorageAdapter';
import { SimulationTrack } from '@/src/types';
import { AuthorizationError, DomainValidationError } from '@/src/utils/errors';

function createTeacherTestContext() {
  const storage = new MemoryStorageAdapter();
  const auth = new AuthService(storage);
  const simRepo = new SimulationRepository(storage);
  const simService = new SimulationService(simRepo, undefined, auth);
  const evidence = new EvidenceService(auth, simRepo, storage);
  const assessment = new AssessmentReviewService(auth, simRepo, evidence, storage);

  return { storage, auth, simRepo, simService, evidence, assessment };
}

describe('WORKSIM Teacher Portal — Metrics, Live Monitoring, Class Policies & Isolation', () => {
  it('computes KPI metrics and live monitoring strictly from real simulation data with zero fake activity', () => {
    const ctx = createTeacherTestContext();
    const { user: elena } = ctx.auth.loginAsDemoUser('usr-teacher-1');
    const { user: maya } = ctx.auth.loginAsDemoUser('usr-student-1');
    if (!maya) throw new Error('Expected demo student Maya');

    // Start a real live IT simulation for Maya Lin and complete one task + advance clock
    const liveSession = ctx.simService.startSimulation(maya, {
      studentId: maya.id,
      track: SimulationTrack.IT,
    });

    ctx.simService.advanceClock(maya, liveSession.sessionId, 15);
    const firstTask = liveSession.tasks[0];
    if (firstTask) {
      ctx.simService.recordWorkspaceAction(maya, {
        sessionId: liveSession.sessionId,
        appId: 'it-mail',
        actionKey: 'acknowledge_onboarding',
        artifactType: 'message',
        summary: 'Completed onboarding briefing check',
        completeTaskIds: [firstTask.id],
      });
    }

    const portal = getTeacherFullPortalOverview(
      elena,
      ctx.auth,
      ctx.simRepo,
      ctx.assessment,
      ctx.evidence,
    );

    // Dr. Elena Rostova is assigned ONLY to cls-cs-204 (2 students: Maya & Marcus)
    expect(portal.assignedClasses).toHaveLength(1);
    expect(portal.metrics.totalStudents).toBe(2);
    expect(portal.metrics.activeSimulationsCount).toBeGreaterThanOrEqual(2);
    expect(portal.metrics.completedSimulationsCount).toBe(2); // Maya seed IT & Business prev runs
    expect(portal.metrics.averageAssessmentScore).toBe(83.5); // (88 + 79) / 2
    expect(portal.metrics.studentsRequiringReviewCount).toBe(1); // sim-maya-it-prev NOT_REVIEWED
    expect(portal.metrics.itParticipationCount).toBeGreaterThanOrEqual(1);
    expect(portal.metrics.businessParticipationCount).toBeGreaterThanOrEqual(1);

    // Live monitoring must reflect the exact real engine session started above
    const mayaLiveRow = portal.liveMonitoringRows.find(
      (r) => r.sessionId === liveSession.sessionId,
    );
    expect(mayaLiveRow).toBeDefined();
    expect(mayaLiveRow?.isEngineBacked).toBe(true);
    expect(mayaLiveRow?.completedTasksCount).toBe(1);
    expect(mayaLiveRow?.recentMeaningfulActions.length).toBeGreaterThan(0);
    expect(
      mayaLiveRow?.recentMeaningfulActions.some((a) =>
        a.summary.includes('Completed onboarding briefing check'),
      ),
    ).toBe(true);

    // Seed-only baseline active session (Marcus) must NOT fabricate fake clock or fake actions
    const marcusSeedRow = portal.liveMonitoringRows.find(
      (r) => r.sessionId === 'sim-marcus-it-01',
    );
    expect(marcusSeedRow).toBeDefined();
    expect(marcusSeedRow?.isEngineBacked).toBe(false);
    expect(marcusSeedRow?.simulatedCurrentTime).toBe('Awaiting live clock sync');
    expect(marcusSeedRow?.provisionalScore).toBeNull();
  });

  it('enforces class track assignment and allowStudentTrackSelection restriction on students', () => {
    const ctx = createTeacherTestContext();
    const { user: elena } = ctx.auth.loginAsDemoUser('usr-teacher-1');
    const { user: maya } = ctx.auth.loginAsDemoUser('usr-student-1');
    if (!maya) throw new Error('Expected demo student Maya');

    // Restrict cls-cs-204 so students cannot freely choose tracks beyond per-student enrollment
    const updatedClass = setClassTrackSelectionPolicy(
      elena,
      'cls-cs-204',
      false,
      ctx.auth,
    );
    expect(updatedClass.allowStudentTrackSelection).toBe(false);

    // Remove Business track enrollment from Maya specifically
    const updatedProfile = toggleStudentTrackEnrollment(
      elena,
      'cls-cs-204',
      maya.id,
      SimulationTrack.Business,
      ctx.auth,
    );
    expect(updatedProfile.enrolledTracks).toEqual([SimulationTrack.IT]);

    // Student portal overview must now only expose IT track to Maya
    const studentView = getStudentPortalOverview(
      maya,
      maya.id,
      ctx.auth,
      ctx.simRepo,
      ctx.assessment,
    );
    expect(studentView.allowStudentTrackSelection).toBe(false);
    expect(studentView.assignedTracks).toEqual([SimulationTrack.IT]);

    // Attempting to launch Business simulation directly via SimulationService must be blocked
    expect(() =>
      ctx.simService.startSimulation(maya, {
        studentId: maya.id,
        track: SimulationTrack.Business,
      }),
    ).toThrow(DomainValidationError);
  });

  it('detects missed deadlines in Individual Student Review without altering student history', () => {
    const ctx = createTeacherTestContext();
    const { user: elena } = ctx.auth.loginAsDemoUser('usr-teacher-1');
    const { user: maya } = ctx.auth.loginAsDemoUser('usr-student-1');
    if (!maya) throw new Error('Expected demo student Maya');

    const session = ctx.simService.startSimulation(maya, {
      studentId: maya.id,
      track: SimulationTrack.IT,
    });

    // Advance simulated clock past the first task due time (e.g. +120 minutes)
    ctx.simService.advanceClock(maya, session.sessionId, 120);
    const updated = ctx.simRepo.loadAllSessions()[session.sessionId];
    expect(updated).toBeDefined();
    if (!updated) throw new Error('Expected updated session');
    expect(updated.tasks[0]?.status).not.toBe(EngineTaskStatus.Completed);

    const detail = getTeacherStudentDetail(
      elena,
      maya.id,
      ctx.auth,
      ctx.simRepo,
      ctx.assessment,
      ctx.evidence,
    );

    const sessionDetail = detail.sessions.find(
      (s) => s.session.id === session.sessionId,
    );
    expect(sessionDetail).toBeDefined();
    expect(sessionDetail?.evidenceBundle.missedDeadlines.length).toBeGreaterThan(0);

    // Check original student history remains untouched in storage
    const storedAfter = JSON.parse(
      ctx.storage.getItem(STORAGE_KEYS.SIMULATION_ENGINE_STATES) ?? '{}',
    );
    expect(storedAfter[session.sessionId].history).toHaveLength(
      updated.history.length,
    );
  });

  it('blocks unassigned teachers and students from reading or modifying other cohorts', () => {
    const ctx = createTeacherTestContext();
    const { user: elena } = ctx.auth.loginAsDemoUser('usr-teacher-1');
    const { user: david } = ctx.auth.loginAsDemoUser('usr-teacher-2');
    const { user: maya } = ctx.auth.loginAsDemoUser('usr-student-1');
    if (!maya) throw new Error('Expected demo student Maya');

    // Elena cannot inspect Priya (cls-bus-310)
    expect(() =>
      getTeacherStudentDetail(
        elena,
        'usr-student-3',
        ctx.auth,
        ctx.simRepo,
        ctx.assessment,
        ctx.evidence,
      ),
    ).toThrow(AuthorizationError);

    // David cannot update policy or student enrollments in Elena's class (cls-cs-204)
    expect(() =>
      setClassTrackSelectionPolicy(david, 'cls-cs-204', false, ctx.auth),
    ).toThrow(AuthorizationError);

    expect(() =>
      toggleStudentTrackEnrollment(
        david,
        'cls-cs-204',
        maya.id,
        SimulationTrack.IT,
        ctx.auth,
      ),
    ).toThrow(AuthorizationError);

    expect(() =>
      toggleTrackForAuthorizedClass(
        david,
        'cls-cs-204',
        SimulationTrack.IT,
        ctx.auth,
      ),
    ).toThrow(AuthorizationError);

    // Students cannot call teacher portal operations
    expect(() =>
      getTeacherFullPortalOverview(
        maya,
        ctx.auth,
        ctx.simRepo,
        ctx.assessment,
        ctx.evidence,
      ),
    ).toThrow(AuthorizationError);

    // Review queue status starts at NOT_REVIEWED for Maya's IT submission
    const portal = getTeacherFullPortalOverview(
      elena,
      ctx.auth,
      ctx.simRepo,
      ctx.assessment,
      ctx.evidence,
    );
    const itRow = portal.reviewQueueRows.find(
      (r) => r.sessionId === 'sim-maya-it-prev',
    );
    expect(itRow?.reviewStatus).toBe(AssessmentReviewStatus.NOT_REVIEWED);
  });
});
