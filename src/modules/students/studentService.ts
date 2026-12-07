import {
  AssessmentReviewService,
  StudentReleasedAssessmentDetail,
  assessmentReviewService as defaultAssessmentService,
} from '@/src/modules/assessment';
import {
  AuthService,
  assertCanAccessStudentRecord,
  assertHasRole,
  authService as defaultAuthService,
} from '@/src/modules/auth';
import {
  SEED_ASSESSMENTS,
  SEED_EVIDENCE_RECORDS,
  SEED_FEEDBACK,
  SEED_SIMULATION_SESSIONS,
} from '@/src/modules/auth/seedData';
import {
  EngineSimulationState,
  SimulationRepository,
  simulationRepository as defaultSimulationRepository,
} from '@/src/modules/simulations/core';
import {
  Assessment,
  ClassGroup,
  Evidence,
  Feedback,
  SimulationSession,
  SimulationStatus,
  SimulationTrack,
  StudentProfile,
  User,
  UserRole,
} from '@/src/types';
import { DomainValidationError } from '@/src/utils/errors';

/**
 * Safe student-facing simulation history row that hides confidential pre-release scores
 * and surfaces transparent original vs adjusted details once released.
 */
export interface StudentSimulationHistoryRow {
  readonly sessionId: string;
  readonly track: SimulationTrack;
  readonly scenarioTitle: string;
  readonly companyName: string;
  readonly status: SimulationStatus;
  readonly completionDate?: string;
  readonly assessmentStatus: 'Released' | 'Pending Release' | 'Not Evaluated';
  readonly releasedScore: number | null;
  readonly originalScore: number | null;
  readonly wasAdjusted: boolean;
  readonly maxScore: number | null;
  readonly teacherFeedback: string | null;
  readonly releasedDetail: StudentReleasedAssessmentDetail | null;
  readonly canResume: boolean;
}

/**
 * Authorized student workspace overview returned to the student dashboard.
 */
export interface StudentPortalOverview {
  readonly student: User;
  readonly profile: StudentProfile;
  readonly classGroup: ClassGroup | null;
  readonly assignedTeacher: User | null;
  readonly assignedTracks: readonly SimulationTrack[];
  readonly allowStudentTrackSelection: boolean;
  readonly activeEngineSessions: readonly EngineSimulationState[];
  readonly completedCount: number;
  readonly sessions: readonly SimulationSession[];
  readonly historyRows: readonly StudentSimulationHistoryRow[];
  readonly evidenceCount: number;
  readonly assessments: readonly Assessment[];
  readonly feedback: readonly Feedback[];
  readonly releasedDetails: readonly StudentReleasedAssessmentDetail[];
}

/**
 * Retrieves private academic records for a target student after enforcing
 * role, record-ownership, and pre-release assessment confidentiality rules.
 */
export function getStudentPortalOverview(
  actor: User | null,
  targetStudentId: string,
  service: AuthService = defaultAuthService,
  simRepo: SimulationRepository = defaultSimulationRepository,
  assessmentSvc: AssessmentReviewService = defaultAssessmentService,
): StudentPortalOverview {
  assertHasRole(actor, [UserRole.Student, UserRole.Teacher, UserRole.Admin]);

  const users = service.getUsers();
  const studentProfiles = service.getStudentProfiles();
  const teacherProfiles = service.getTeacherProfiles();
  const classGroups = service.getClassGroups();

  try {
    assertCanAccessStudentRecord(actor, targetStudentId, {
      classGroups,
      studentProfiles,
      teacherProfiles,
    });
  } catch (err) {
    if (actor) {
      service.recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'READ_STUDENT_RECORD',
        resourceType: 'student_record',
        resourceId: targetStudentId,
        outcome: 'denied',
      });
    }
    throw err;
  }

  const student = users.find(
    (u) => u.id === targetStudentId && u.role === UserRole.Student,
  );
  const profile = studentProfiles.find((p) => p.userId === targetStudentId);

  if (!student || !profile) {
    throw new DomainValidationError('Student profile could not be located.');
  }

  const classGroup =
    classGroups.find((group) => group.id === profile.classGroupId) ?? null;

  const assignedTeacherId = classGroup?.teacherIds[0];
  const assignedTeacher = assignedTeacherId
    ? users.find((u) => u.id === assignedTeacherId) ?? null
    : null;

  const allowStudentTrackSelection =
    classGroup?.allowStudentTrackSelection !== false;

  const classAssignedTracks = classGroup?.assignedTracks ?? [];
  const assignedTracks = allowStudentTrackSelection
    ? classAssignedTracks
    : classAssignedTracks.filter((track) =>
        profile.enrolledTracks.includes(track),
      );

  const engineSessions = simRepo.listSessionsForStudent(targetStudentId);
  const activeEngineSessions = engineSessions.filter(
    (s) =>
      s.status === SimulationStatus.InProgress ||
      s.status === SimulationStatus.Paused ||
      s.status === SimulationStatus.Ready,
  );

  const engineIds = new Set(engineSessions.map((s) => s.sessionId));
  const seedSessions = SEED_SIMULATION_SESSIONS.filter(
    (session) =>
      session.studentId === targetStudentId && !engineIds.has(session.id),
  );

  const isStudentViewer = actor?.role === UserRole.Student;
  const releasedDetails: StudentReleasedAssessmentDetail[] = [];

  const engineHistoryRows: StudentSimulationHistoryRow[] = engineSessions.map(
    (session) => {
      const resolved = assessmentSvc.getOrComputeAssessmentForSession(
        actor,
        session.sessionId,
      );
      const transparency = assessmentSvc.getStudentTransparencyView(
        actor,
        targetStudentId,
        session.sessionId,
      );

      const isReleased =
        transparency !== null || (resolved?.scoreReleased === true && !isStudentViewer);

      if (transparency) {
        releasedDetails.push(transparency);
      }

      const isEvaluatable =
        session.status === SimulationStatus.Submitted ||
        session.status === SimulationStatus.Completed ||
        session.status === SimulationStatus.Assessed;

      return {
        sessionId: session.sessionId,
        track: session.track,
        scenarioTitle: session.scenarioTitle,
        companyName: session.companyName,
        status: session.status,
        completionDate: session.submittedAt ?? session.completedAt,
        assessmentStatus: transparency
          ? 'Released'
          : isEvaluatable
            ? 'Pending Release'
            : 'Not Evaluated',
        releasedScore: transparency
          ? transparency.finalTotalScore
          : !isStudentViewer && resolved
            ? resolved.effectiveTotalScore
            : null,
        originalScore: transparency
          ? transparency.originalTotalScore
          : !isStudentViewer && resolved
            ? resolved.originalTotalScore
            : null,
        wasAdjusted: transparency?.wasAdjusted ?? false,
        maxScore: transparency
          ? transparency.maxScore
          : !isStudentViewer && resolved
            ? resolved.maxScore
            : null,
        teacherFeedback: transparency?.feedback.generalFeedback || null,
        releasedDetail: transparency,
        canResume:
          !isReleased &&
          (session.status === SimulationStatus.InProgress ||
            session.status === SimulationStatus.Paused ||
            session.status === SimulationStatus.Ready),
      };
    },
  );

  const rawSeedAssessments = SEED_ASSESSMENTS.filter(
    (item) => item.studentId === targetStudentId,
  );

  const seedHistoryRows: StudentSimulationHistoryRow[] = seedSessions.map(
    (session) => {
      const seedAssessment = rawSeedAssessments.find(
        (a) => a.sessionId === session.id,
      );
      const transparency = assessmentSvc.getStudentTransparencyView(
        actor,
        targetStudentId,
        session.id,
      );
      const resolved = assessmentSvc.getOrComputeAssessmentForSession(
        actor,
        session.id,
      );

      if (transparency) {
        releasedDetails.push(transparency);
      }

      const isReleased =
        transparency !== null ||
        (resolved?.scoreReleased ?? seedAssessment?.scoreReleased === true);

      const fallbackSeedFb =
        seedAssessment && isReleased
          ? SEED_FEEDBACK.find((f) => f.assessmentId === seedAssessment.id)
          : undefined;

      const scoreToDisplay = transparency
        ? transparency.finalTotalScore
        : !isStudentViewer && (resolved || seedAssessment)
          ? resolved?.effectiveTotalScore ?? seedAssessment?.totalScore ?? null
          : null;

      return {
        sessionId: session.id,
        track: session.track,
        scenarioTitle: session.scenarioTitle,
        companyName: session.companyName,
        status: session.status,
        completionDate: session.submittedAt ?? session.updatedAt,
        assessmentStatus: transparency
          ? 'Released'
          : !seedAssessment && !resolved
            ? 'Not Evaluated'
            : isReleased
              ? 'Released'
              : 'Pending Release',
        releasedScore: scoreToDisplay,
        originalScore: transparency
          ? transparency.originalTotalScore
          : !isStudentViewer
            ? resolved?.originalTotalScore ?? seedAssessment?.totalScore ?? null
            : null,
        wasAdjusted: transparency?.wasAdjusted ?? false,
        maxScore:
          transparency?.maxScore ??
          (!isStudentViewer
            ? resolved?.maxScore ?? seedAssessment?.maxScore ?? null
            : null),
        teacherFeedback:
          transparency?.feedback.generalFeedback ||
          fallbackSeedFb?.summary ||
          null,
        releasedDetail: transparency,
        canResume: false,
      };
    },
  );

  const historyRows = [...engineHistoryRows, ...seedHistoryRows];
  const completedCount = historyRows.filter(
    (r) =>
      r.status === SimulationStatus.Completed ||
      r.status === SimulationStatus.Submitted ||
      r.status === SimulationStatus.Assessed,
  ).length;

  const visibleAssessments: Assessment[] = releasedDetails.map((detail) => ({
    id: detail.assessmentId,
    sessionId: detail.sessionId,
    studentId: targetStudentId,
    track: detail.track,
    totalScore: detail.finalTotalScore,
    maxScore: detail.maxScore,
    competencyScores: Object.fromEntries(
      detail.competencies.map((c) => [c.competencyId, c.effectiveScore]),
    ),
    evaluatedAt: detail.releasedAt ?? new Date().toISOString(),
    evaluatorId: assignedTeacherId ?? 'instructor',
    scoreReleased: true,
  }));

  const visibleFeedback: Feedback[] = releasedDetails
    .filter(
      (detail) =>
        Boolean(detail.feedback.generalFeedback) ||
        detail.feedback.strengths.length > 0 ||
        detail.feedback.improvementRecommendations.length > 0,
    )
    .map((detail) => ({
      id: `fb-${detail.assessmentId}`,
      assessmentId: detail.assessmentId,
      sessionId: detail.sessionId,
      authorId: detail.feedback.authorId ?? assignedTeacherId ?? 'instructor',
      summary: detail.feedback.generalFeedback,
      strengths: detail.feedback.strengths,
      growthAreas: detail.feedback.improvementRecommendations,
      createdAt: detail.feedback.updatedAt ?? detail.releasedAt ?? new Date().toISOString(),
    }));

  const seedEvidenceCount = SEED_EVIDENCE_RECORDS.filter(
    (item) => item.studentId === targetStudentId,
  ).length;
  const engineEvidenceCount = engineSessions.reduce(
    (sum, s) => sum + s.evidence.length,
    0,
  );

  return {
    student,
    profile,
    classGroup,
    assignedTeacher,
    assignedTracks,
    allowStudentTrackSelection,
    activeEngineSessions,
    completedCount,
    sessions: seedSessions,
    historyRows,
    evidenceCount: seedEvidenceCount + engineEvidenceCount,
    assessments: visibleAssessments,
    feedback: visibleFeedback,
    releasedDetails,
  };
}

/**
 * Returns private evidence records owned by the target student after verifying access.
 */
export function getStudentEvidenceRecords(
  actor: User | null,
  targetStudentId: string,
  service: AuthService = defaultAuthService,
): readonly Evidence[] {
  assertHasRole(actor, [UserRole.Student, UserRole.Teacher, UserRole.Admin]);

  const studentProfiles = service.getStudentProfiles();
  const teacherProfiles = service.getTeacherProfiles();
  const classGroups = service.getClassGroups();

  try {
    assertCanAccessStudentRecord(actor, targetStudentId, {
      classGroups,
      studentProfiles,
      teacherProfiles,
    });
  } catch (err) {
    if (actor) {
      service.recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'READ_STUDENT_EVIDENCE',
        resourceType: 'evidence',
        resourceId: targetStudentId,
        outcome: 'denied',
      });
    }
    throw err;
  }

  return SEED_EVIDENCE_RECORDS.filter(
    (record) => record.studentId === targetStudentId,
  );
}
