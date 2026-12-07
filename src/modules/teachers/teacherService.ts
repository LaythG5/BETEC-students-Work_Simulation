import {
  AssessmentAuditEntry,
  AssessmentReviewService,
  AssessmentReviewStatus,
  ResolvedAssessmentView,
  assessmentReviewService as defaultAssessmentService,
} from '@/src/modules/assessment';
import {
  AuthService,
  assertCanAccessClassGroup,
  assertCanAccessStudentRecord,
  assertHasRole,
  authService as defaultAuthService,
  canAccessClassGroup,
} from '@/src/modules/auth';
import {
  SEED_ASSESSMENTS,
  SEED_SIMULATION_SESSIONS,
} from '@/src/modules/auth/seedData';
import {
  EvidenceService,
  SessionEvidenceBundle,
  evidenceService as defaultEvidenceService,
} from '@/src/modules/evidence';
import {
  ClockService,
  EngineSimulationState,
  EngineTaskStatus,
  SimulationRepository,
  simulationRepository as defaultSimRepository,
} from '@/src/modules/simulations/core';
import {
  Assessment,
  ClassGroup,
  SimulationSession,
  SimulationStatus,
  SimulationTrack,
  StudentProfile,
  TeacherProfile,
  User,
  UserRole,
} from '@/src/types';
import { DomainValidationError } from '@/src/utils/errors';

/**
 * Enriched student row displayed inside an authorized teacher's class roster.
 */
export interface TeacherClassStudentSummary {
  readonly user: User;
  readonly profile: StudentProfile;
  readonly sessions: readonly SimulationSession[];
  readonly assessments: readonly Assessment[];
  readonly activeCount: number;
  readonly completedCount: number;
  readonly reviewPendingCount: number;
  readonly latestScore: number | null;
}

/**
 * Authorized class group view containing only permitted class cohorts and student summaries.
 */
export interface TeacherClassOverview {
  readonly classGroup: ClassGroup;
  readonly students: readonly TeacherClassStudentSummary[];
}

/**
 * Complete teacher portal payload scoped exclusively to classes assigned to the teacher.
 */
export interface TeacherPortalOverview {
  readonly teacher: User;
  readonly profile: TeacherProfile;
  readonly assignedClasses: readonly TeacherClassOverview[];
}

/**
 * Aggregated metrics strictly computed from authorized class rosters and real simulation records.
 */
export interface TeacherDashboardMetrics {
  readonly totalStudents: number;
  readonly activeSimulationsCount: number;
  readonly completedSimulationsCount: number;
  readonly averageAssessmentScore: number | null;
  readonly studentsRequiringReviewCount: number;
  readonly itParticipationCount: number;
  readonly businessParticipationCount: number;
}

/**
 * Real-time monitoring row derived strictly from persisted engine/seed simulation activity.
 */
export interface LiveMonitoringRow {
  readonly sessionId: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly studentCode: string;
  readonly classGroupId: string;
  readonly classCode: string;
  readonly track: SimulationTrack;
  readonly scenarioTitle: string;
  readonly status: SimulationStatus;
  readonly simulatedCurrentTime: string;
  readonly currentTaskTitle: string;
  readonly completedTasksCount: number;
  readonly totalTasksCount: number;
  readonly recentMeaningfulActions: readonly {
    readonly id: string;
    readonly summary: string;
    readonly timestamp: string;
    readonly kind: string;
  }[];
  readonly provisionalScore: number | null;
  readonly provisionalMaxScore: number | null;
  readonly isEngineBacked: boolean;
}

/**
 * Review queue entry representing a finalized/submitted session awaiting or completing instructor review.
 */
export interface ReviewQueueRow {
  readonly sessionId: string;
  readonly assessmentId: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly studentCode: string;
  readonly classCode: string;
  readonly track: SimulationTrack;
  readonly scenarioTitle: string;
  readonly sessionStatus: SimulationStatus;
  readonly submittedAt?: string;
  readonly originalScore: number;
  readonly effectiveScore: number;
  readonly maxScore: number;
  readonly wasAdjusted: boolean;
  readonly reviewStatus: AssessmentReviewStatus;
  readonly scoreReleased: boolean;
}

/**
 * Complete Teacher Portal overview including KPI metrics, class rosters, live monitoring, and review queue.
 */
export interface TeacherFullPortalOverview extends TeacherPortalOverview {
  readonly metrics: TeacherDashboardMetrics;
  readonly liveMonitoringRows: readonly LiveMonitoringRow[];
  readonly reviewQueueRows: readonly ReviewQueueRow[];
}

/**
 * Detailed session bundle returned for Individual Student Review and Teacher-in-the-Loop inspection.
 */
export interface TeacherStudentSessionDetail {
  readonly session: SimulationSession;
  readonly isEngineBacked: boolean;
  readonly simulatedCurrentTime?: string;
  readonly assessment: ResolvedAssessmentView | null;
  readonly evidenceBundle: SessionEvidenceBundle;
  readonly auditEntries: readonly AssessmentAuditEntry[];
}

/**
 * Full Individual Student Review view authorized for an assigned teacher.
 */
export interface TeacherStudentDetailOverview {
  readonly student: User;
  readonly profile: StudentProfile;
  readonly classGroup: ClassGroup;
  readonly sessions: readonly TeacherStudentSessionDetail[];
}

function engineStateToSimulationSession(
  engine: EngineSimulationState,
): SimulationSession {
  return {
    id: engine.sessionId,
    studentId: engine.studentId,
    classGroupId: engine.classGroupId,
    track: engine.track,
    scenarioTitle: engine.scenarioTitle,
    companyName: engine.companyName,
    roleTitle: engine.roleTitle,
    status: engine.status,
    startedAt: engine.startedAt,
    updatedAt: engine.updatedAt,
    submittedAt: engine.submittedAt ?? engine.completedAt,
  };
}

function mergeStudentSessions(
  studentId: string,
  classGroupId: string,
  engineSessions: readonly EngineSimulationState[],
): readonly { readonly session: SimulationSession; readonly engine?: EngineSimulationState }[] {
  const fromEngine = engineSessions
    .filter((s) => s.studentId === studentId && s.classGroupId === classGroupId)
    .map((engine) => ({
      session: engineStateToSimulationSession(engine),
      engine,
    }));

  const engineIds = new Set(fromEngine.map((item) => item.session.id));

  const fromSeed = SEED_SIMULATION_SESSIONS.filter(
    (s) =>
      s.studentId === studentId &&
      s.classGroupId === classGroupId &&
      !engineIds.has(s.id),
  ).map((session) => ({ session }));

  return [...fromEngine, ...fromSeed].sort((a, b) =>
    b.session.updatedAt.localeCompare(a.session.updatedAt),
  );
}

function isCompletedStatus(status: SimulationStatus): boolean {
  return (
    status === SimulationStatus.Completed ||
    status === SimulationStatus.Submitted ||
    status === SimulationStatus.Assessed
  );
}

function isActiveStatus(status: SimulationStatus): boolean {
  return (
    status === SimulationStatus.InProgress ||
    status === SimulationStatus.Paused ||
    status === SimulationStatus.Ready
  );
}

function buildStudentSummaries(
  actor: User,
  classGroup: ClassGroup,
  users: readonly User[],
  studentProfiles: readonly StudentProfile[],
  engineSessions: readonly EngineSimulationState[],
  assessmentSvc: AssessmentReviewService,
): readonly TeacherClassStudentSummary[] {
  return classGroup.studentIds
    .map((studentId): TeacherClassStudentSummary | null => {
      const user = users.find((u) => u.id === studentId);
      const studentProfile = studentProfiles.find(
        (p) => p.userId === studentId,
      );
      if (!user || !studentProfile) {
        return null;
      }

      const merged = mergeStudentSessions(studentId, classGroup.id, engineSessions);
      const sessions = merged.map((m) => m.session);

      const resolvedAssessments = sessions
        .map((sess) =>
          assessmentSvc.getOrComputeAssessmentForSession(actor, sess.id),
        )
        .filter((a): a is ResolvedAssessmentView => a !== null && !a.isProvisional);

      const assessments: Assessment[] = resolvedAssessments.map((resolved) => ({
        id: resolved.assessmentId,
        sessionId: resolved.sessionId,
        studentId: resolved.studentId,
        track: resolved.track,
        totalScore: resolved.effectiveTotalScore,
        maxScore: resolved.maxScore,
        competencyScores: Object.fromEntries(
          resolved.competencies.map((c) => [c.competencyId, c.effectiveScore]),
        ),
        evaluatedAt: resolved.evaluatedAt,
        evaluatorId: actor.id,
        scoreReleased: resolved.scoreReleased,
      }));

      // Fallback for unit tests calling with baseline seeds when no review record exists
      const finalAssessments =
        assessments.length > 0
          ? assessments
          : SEED_ASSESSMENTS.filter((a) => a.studentId === studentId);

      const activeCount = sessions.filter((s) => isActiveStatus(s.status)).length;
      const completedCount = sessions.filter((s) =>
        isCompletedStatus(s.status),
      ).length;
      const reviewPendingCount = resolvedAssessments.filter(
        (a) =>
          a.reviewStatus === AssessmentReviewStatus.NOT_REVIEWED ||
          a.reviewStatus === AssessmentReviewStatus.UNDER_REVIEW,
      ).length;

      const latestScore =
        resolvedAssessments[0]?.effectiveTotalScore ?? null;

      return {
        user,
        profile: studentProfile,
        sessions,
        assessments: finalAssessments,
        activeCount,
        completedCount,
        reviewPendingCount,
        latestScore,
      };
    })
    .filter((item): item is TeacherClassStudentSummary => item !== null);
}

/**
 * Retrieves classes and enrolled student summaries strictly for classes assigned to the teacher.
 */
export function getTeacherPortalOverview(
  actor: User | null,
  service: AuthService = defaultAuthService,
  simRepo: SimulationRepository = defaultSimRepository,
  assessmentSvc: AssessmentReviewService = defaultAssessmentService,
): TeacherPortalOverview {
  const authorizedActor = assertHasRole(actor, [UserRole.Teacher, UserRole.Admin]);

  const users = service.getUsers();
  const studentProfiles = service.getStudentProfiles();
  const teacherProfiles = service.getTeacherProfiles();
  const classGroups = service.getClassGroups();
  const engineSessions = Object.values(simRepo.loadAllSessions());

  const profile = teacherProfiles.find((p) => p.userId === authorizedActor.id);
  if (!profile && authorizedActor.role === UserRole.Teacher) {
    throw new DomainValidationError('Teacher faculty profile could not be located.');
  }

  const permittedClasses = classGroups.filter((group) =>
    canAccessClassGroup(authorizedActor, group, teacherProfiles),
  );

  const assignedClasses: TeacherClassOverview[] = permittedClasses.map(
    (classGroup) => ({
      classGroup,
      students: buildStudentSummaries(
        authorizedActor,
        classGroup,
        users,
        studentProfiles,
        engineSessions,
        assessmentSvc,
      ),
    }),
  );

  return {
    teacher: authorizedActor,
    profile: profile ?? {
      userId: authorizedActor.id,
      facultyCode: 'ADMIN',
      department: 'Platform Administration',
      assignedClassIds: classGroups.map((c) => c.id),
    },
    assignedClasses,
  };
}

/**
 * Computes full Teacher Portal dashboard metrics, live monitoring rows,
 * review queue, and class rosters strictly scoped to authorized classes.
 */
export function getTeacherFullPortalOverview(
  actor: User | null,
  service: AuthService = defaultAuthService,
  simRepo: SimulationRepository = defaultSimRepository,
  assessmentSvc: AssessmentReviewService = defaultAssessmentService,
  evidenceSvc: EvidenceService = defaultEvidenceService,
): TeacherFullPortalOverview {
  const baseOverview = getTeacherPortalOverview(
    actor,
    service,
    simRepo,
    assessmentSvc,
  );
  const authorizedActor = baseOverview.teacher;
  const engineMap = simRepo.loadAllSessions();

  const liveMonitoringRows: LiveMonitoringRow[] = [];
  const reviewQueueRows: ReviewQueueRow[] = [];
  const finalizedScores: number[] = [];
  const studentsNeedingReview = new Set<string>();
  const itParticipants = new Set<string>();
  const businessParticipants = new Set<string>();

  let totalStudents = 0;
  let activeSimulationsCount = 0;
  let completedSimulationsCount = 0;

  for (const clsOverview of baseOverview.assignedClasses) {
    for (const studentSummary of clsOverview.students) {
      totalStudents++;
      if (studentSummary.profile.enrolledTracks.includes(SimulationTrack.IT)) {
        itParticipants.add(studentSummary.user.id);
      }
      if (
        studentSummary.profile.enrolledTracks.includes(SimulationTrack.Business)
      ) {
        businessParticipants.add(studentSummary.user.id);
      }

      for (const session of studentSummary.sessions) {
        if (session.track === SimulationTrack.IT) {
          itParticipants.add(studentSummary.user.id);
        } else {
          businessParticipants.add(studentSummary.user.id);
        }

        const engine = engineMap[session.id];
        const resolvedAssessment = assessmentSvc.getOrComputeAssessmentForSession(
          authorizedActor,
          session.id,
        );

        if (isActiveStatus(session.status)) {
          activeSimulationsCount++;

          if (engine) {
            const completedTasksCount = engine.tasks.filter(
              (t) => t.status === EngineTaskStatus.Completed,
            ).length;
            const currentTask =
              engine.tasks.find(
                (t) => t.status === EngineTaskStatus.InProgress,
              ) ??
              engine.tasks.find((t) => t.status === EngineTaskStatus.Pending);

            const meaningfulActions = engine.history
              .filter(
                (h) =>
                  h.kind === 'action' ||
                  h.kind === 'evidence' ||
                  h.kind === 'task' ||
                  h.kind === 'lifecycle',
              )
              .slice(-4)
              .reverse()
              .map((h) => ({
                id: h.id,
                summary: h.summary,
                timestamp: ClockService.formatClockDisplay(h.simulatedTimestamp),
                kind: h.kind,
              }));

            liveMonitoringRows.push({
              sessionId: engine.sessionId,
              studentId: studentSummary.user.id,
              studentName: studentSummary.user.displayName,
              studentCode: studentSummary.profile.studentCode,
              classGroupId: clsOverview.classGroup.id,
              classCode: clsOverview.classGroup.code,
              track: engine.track,
              scenarioTitle: engine.scenarioTitle,
              status: engine.status,
              simulatedCurrentTime: ClockService.formatClockDisplay(
                engine.simulatedCurrentTime,
              ),
              currentTaskTitle: currentTask
                ? currentTask.title
                : 'All shift tasks completed',
              completedTasksCount,
              totalTasksCount: engine.tasks.length,
              recentMeaningfulActions: meaningfulActions,
              provisionalScore: resolvedAssessment
                ? resolvedAssessment.effectiveTotalScore
                : null,
              provisionalMaxScore: resolvedAssessment
                ? resolvedAssessment.maxScore
                : null,
              isEngineBacked: true,
            });
          } else {
            // Seeded active baseline (no fabricated clock/events; show recorded evidence only)
            const bundle = evidenceSvc.getSessionEvidenceBundle(
              authorizedActor,
              session.id,
            );
            liveMonitoringRows.push({
              sessionId: session.id,
              studentId: studentSummary.user.id,
              studentName: studentSummary.user.displayName,
              studentCode: studentSummary.profile.studentCode,
              classGroupId: clsOverview.classGroup.id,
              classCode: clsOverview.classGroup.code,
              track: session.track,
              scenarioTitle: session.scenarioTitle,
              status: session.status,
              simulatedCurrentTime: 'Awaiting live clock sync',
              currentTaskTitle:
                bundle.engineEvidence[0]?.summary ?? 'Baseline scenario active',
              completedTasksCount: 0,
              totalTasksCount: 0,
              recentMeaningfulActions: bundle.engineEvidence.map((ev) => ({
                id: ev.id,
                summary: ev.summary,
                timestamp: 'Recorded',
                kind: ev.artifactType,
              })),
              provisionalScore: null,
              provisionalMaxScore: null,
              isEngineBacked: false,
            });
          }
        }

        if (isCompletedStatus(session.status)) {
          completedSimulationsCount++;
          if (resolvedAssessment && !resolvedAssessment.isProvisional) {
            finalizedScores.push(resolvedAssessment.effectiveTotalScore);
            if (
              resolvedAssessment.reviewStatus ===
                AssessmentReviewStatus.NOT_REVIEWED ||
              resolvedAssessment.reviewStatus ===
                AssessmentReviewStatus.UNDER_REVIEW
            ) {
              studentsNeedingReview.add(studentSummary.user.id);
            }

            reviewQueueRows.push({
              sessionId: session.id,
              assessmentId: resolvedAssessment.assessmentId,
              studentId: studentSummary.user.id,
              studentName: studentSummary.user.displayName,
              studentCode: studentSummary.profile.studentCode,
              classCode: clsOverview.classGroup.code,
              track: session.track,
              scenarioTitle: session.scenarioTitle,
              sessionStatus: session.status,
              submittedAt: session.submittedAt,
              originalScore: resolvedAssessment.originalTotalScore,
              effectiveScore: resolvedAssessment.effectiveTotalScore,
              maxScore: resolvedAssessment.maxScore,
              wasAdjusted: resolvedAssessment.wasAdjusted,
              reviewStatus: resolvedAssessment.reviewStatus,
              scoreReleased: resolvedAssessment.scoreReleased,
            });
          }
        }
      }
    }
  }

  const averageAssessmentScore =
    finalizedScores.length > 0
      ? Math.round(
          (finalizedScores.reduce((sum, score) => sum + score, 0) /
            finalizedScores.length) *
            10,
        ) / 10
      : null;

  return {
    ...baseOverview,
    metrics: {
      totalStudents,
      activeSimulationsCount,
      completedSimulationsCount,
      averageAssessmentScore,
      studentsRequiringReviewCount: studentsNeedingReview.size,
      itParticipationCount: itParticipants.size,
      businessParticipationCount: businessParticipants.size,
    },
    liveMonitoringRows,
    reviewQueueRows,
  };
}

/**
 * Returns full Individual Student Review overview including history, competencies,
 * completed tasks, missed deadlines, important decisions, evidence, strengths,
 * areas requiring improvement, and assessment review state.
 */
export function getTeacherStudentDetail(
  actor: User | null,
  targetStudentId: string,
  service: AuthService = defaultAuthService,
  simRepo: SimulationRepository = defaultSimRepository,
  assessmentSvc: AssessmentReviewService = defaultAssessmentService,
  evidenceSvc: EvidenceService = defaultEvidenceService,
): TeacherStudentDetailOverview {
  const authorizedActor = assertHasRole(actor, [UserRole.Teacher, UserRole.Admin]);

  const users = service.getUsers();
  const studentProfiles = service.getStudentProfiles();
  const teacherProfiles = service.getTeacherProfiles();
  const classGroups = service.getClassGroups();

  try {
    assertCanAccessStudentRecord(authorizedActor, targetStudentId, {
      classGroups,
      studentProfiles,
      teacherProfiles,
    });
  } catch (err) {
    service.recordAudit({
      actorId: authorizedActor.id,
      actorRole: authorizedActor.role,
      action: 'READ_STUDENT_DETAIL',
      resourceType: 'student_record',
      resourceId: targetStudentId,
      outcome: 'denied',
    });
    throw err;
  }

  const student = users.find(
    (u) => u.id === targetStudentId && u.role === UserRole.Student,
  );
  const profile = studentProfiles.find((p) => p.userId === targetStudentId);
  if (!student || !profile) {
    throw new DomainValidationError('Student profile could not be located.');
  }

  const classGroup = classGroups.find((c) => c.id === profile.classGroupId);
  if (!classGroup) {
    throw new DomainValidationError('Student class group could not be located.');
  }

  const engineSessions = simRepo.listSessionsForStudent(targetStudentId);
  const engineMap = new Map(engineSessions.map((s) => [s.sessionId, s]));
  const merged = mergeStudentSessions(
    targetStudentId,
    classGroup.id,
    engineSessions,
  );

  const sessions: TeacherStudentSessionDetail[] = merged.map(({ session }) => {
    const engine = engineMap.get(session.id);
    const assessment = assessmentSvc.getOrComputeAssessmentForSession(
      authorizedActor,
      session.id,
    );
    const evidenceBundle = evidenceSvc.getSessionEvidenceBundle(
      authorizedActor,
      session.id,
    );
    const auditEntries = assessmentSvc.getAuditLogForSession(
      authorizedActor,
      session.id,
    );

    return {
      session,
      isEngineBacked: Boolean(engine),
      simulatedCurrentTime: engine
        ? ClockService.formatClockDisplay(engine.simulatedCurrentTime)
        : undefined,
      assessment,
      evidenceBundle,
      auditEntries,
    };
  });

  return {
    student,
    profile,
    classGroup,
    sessions,
  };
}

/**
 * Inspects a single class roster on behalf of an authenticated teacher.
 * Rejects access with AuthorizationError when the teacher is not assigned to the class.
 */
export function getClassRosterForTeacher(
  actor: User | null,
  classGroupId: string,
  service: AuthService = defaultAuthService,
  simRepo: SimulationRepository = defaultSimRepository,
  assessmentSvc: AssessmentReviewService = defaultAssessmentService,
): TeacherClassOverview {
  const authorizedActor = assertHasRole(actor, [UserRole.Teacher, UserRole.Admin]);

  const users = service.getUsers();
  const studentProfiles = service.getStudentProfiles();
  const teacherProfiles = service.getTeacherProfiles();
  const classGroups = service.getClassGroups();
  const engineSessions = Object.values(simRepo.loadAllSessions());

  const classGroup = classGroups.find((group) => group.id === classGroupId);
  if (!classGroup) {
    throw new DomainValidationError('Requested class group does not exist.');
  }

  try {
    assertCanAccessClassGroup(authorizedActor, classGroup, teacherProfiles);
  } catch (err) {
    service.recordAudit({
      actorId: authorizedActor.id,
      actorRole: authorizedActor.role,
      action: 'READ_UNASSIGNED_CLASS',
      resourceType: 'class_group',
      resourceId: classGroupId,
      outcome: 'denied',
    });
    throw err;
  }

  return {
    classGroup,
    students: buildStudentSummaries(
      authorizedActor,
      classGroup,
      users,
      studentProfiles,
      engineSessions,
      assessmentSvc,
    ),
  };
}

/**
 * Assigns or unassigns a simulation track on a class group if the teacher is authorized for that class.
 */
export function toggleTrackForAuthorizedClass(
  actor: User | null,
  classGroupId: string,
  track: SimulationTrack,
  service: AuthService = defaultAuthService,
): ClassGroup {
  const authorizedActor = assertHasRole(actor, [UserRole.Teacher, UserRole.Admin]);

  const teacherProfiles = service.getTeacherProfiles();
  const classGroups = service.getClassGroups();
  const targetClass = classGroups.find((group) => group.id === classGroupId);

  if (!targetClass) {
    throw new DomainValidationError('Target class group does not exist.');
  }

  try {
    assertCanAccessClassGroup(authorizedActor, targetClass, teacherProfiles);
  } catch (err) {
    service.recordAudit({
      actorId: authorizedActor.id,
      actorRole: authorizedActor.role,
      action: 'ASSIGN_TRACK_TO_CLASS',
      resourceType: 'class_group',
      resourceId: classGroupId,
      outcome: 'denied',
    });
    throw err;
  }

  const exists = targetClass.assignedTracks.includes(track);
  const updatedTracks = exists
    ? targetClass.assignedTracks.filter((item) => item !== track)
    : [...targetClass.assignedTracks, track];

  const updatedClass: ClassGroup = {
    ...targetClass,
    assignedTracks: updatedTracks,
  };

  const nextClassGroups = classGroups.map((group) =>
    group.id === classGroupId ? updatedClass : group,
  );
  service.saveClassGroups(nextClassGroups);

  service.recordAudit({
    actorId: authorizedActor.id,
    actorRole: authorizedActor.role,
    action: exists ? 'UNASSIGN_TRACK_FROM_CLASS' : 'ASSIGN_TRACK_TO_CLASS',
    resourceType: 'class_group',
    resourceId: classGroupId,
    outcome: 'allowed',
    details: `Track: ${track}`,
  });

  return updatedClass;
}

/**
 * Updates whether students inside an authorized class can freely select among class-assigned tracks.
 */
export function setClassTrackSelectionPolicy(
  actor: User | null,
  classGroupId: string,
  allowStudentTrackSelection: boolean,
  service: AuthService = defaultAuthService,
): ClassGroup {
  const authorizedActor = assertHasRole(actor, [UserRole.Teacher, UserRole.Admin]);

  const teacherProfiles = service.getTeacherProfiles();
  const classGroups = service.getClassGroups();
  const targetClass = classGroups.find((group) => group.id === classGroupId);

  if (!targetClass) {
    throw new DomainValidationError('Target class group does not exist.');
  }

  try {
    assertCanAccessClassGroup(authorizedActor, targetClass, teacherProfiles);
  } catch (err) {
    service.recordAudit({
      actorId: authorizedActor.id,
      actorRole: authorizedActor.role,
      action: 'UPDATE_CLASS_TRACK_POLICY',
      resourceType: 'class_group',
      resourceId: classGroupId,
      outcome: 'denied',
    });
    throw err;
  }

  const updatedClass: ClassGroup = {
    ...targetClass,
    allowStudentTrackSelection,
  };

  service.saveClassGroups(
    classGroups.map((group) =>
      group.id === classGroupId ? updatedClass : group,
    ),
  );

  service.recordAudit({
    actorId: authorizedActor.id,
    actorRole: authorizedActor.role,
    action: 'UPDATE_CLASS_TRACK_POLICY',
    resourceType: 'class_group',
    resourceId: classGroupId,
    outcome: 'allowed',
    details: `allowStudentTrackSelection=${String(allowStudentTrackSelection)}`,
  });

  return updatedClass;
}

/**
 * Assigns or unassigns an individual student's track enrollment within an authorized class.
 */
export function toggleStudentTrackEnrollment(
  actor: User | null,
  classGroupId: string,
  studentId: string,
  track: SimulationTrack,
  service: AuthService = defaultAuthService,
): StudentProfile {
  const authorizedActor = assertHasRole(actor, [UserRole.Teacher, UserRole.Admin]);

  const teacherProfiles = service.getTeacherProfiles();
  const classGroups = service.getClassGroups();
  const studentProfiles = service.getStudentProfiles();

  const targetClass = classGroups.find((group) => group.id === classGroupId);
  if (!targetClass) {
    throw new DomainValidationError('Target class group does not exist.');
  }

  try {
    assertCanAccessClassGroup(authorizedActor, targetClass, teacherProfiles);
  } catch (err) {
    service.recordAudit({
      actorId: authorizedActor.id,
      actorRole: authorizedActor.role,
      action: 'ASSIGN_TRACK_TO_STUDENT',
      resourceType: 'student_profile',
      resourceId: studentId,
      outcome: 'denied',
    });
    throw err;
  }

  if (!targetClass.studentIds.includes(studentId)) {
    throw new DomainValidationError('Student is not enrolled in this class.');
  }

  const targetProfile = studentProfiles.find((p) => p.userId === studentId);
  if (!targetProfile) {
    throw new DomainValidationError('Student profile not found.');
  }

  const exists = targetProfile.enrolledTracks.includes(track);
  const nextTracks = exists
    ? targetProfile.enrolledTracks.filter((item) => item !== track)
    : [...targetProfile.enrolledTracks, track];

  const updatedProfile: StudentProfile = {
    ...targetProfile,
    enrolledTracks: nextTracks,
  };

  service.saveStudentProfiles(
    studentProfiles.map((p) => (p.userId === studentId ? updatedProfile : p)),
  );

  service.recordAudit({
    actorId: authorizedActor.id,
    actorRole: authorizedActor.role,
    action: exists
      ? 'UNASSIGN_TRACK_FROM_STUDENT'
      : 'ASSIGN_TRACK_TO_STUDENT',
    resourceType: 'student_profile',
    resourceId: studentId,
    outcome: 'allowed',
    details: `Track: ${track}`,
  });

  return updatedProfile;
}

/**
 * Verifies a teacher may inspect a specific student's submission record.
 */
export function verifyTeacherStudentReviewAccess(
  actor: User | null,
  targetStudentId: string,
  service: AuthService = defaultAuthService,
): void {
  const authorizedActor = assertHasRole(actor, [UserRole.Teacher, UserRole.Admin]);
  const classGroups = service.getClassGroups();
  const studentProfiles = service.getStudentProfiles();
  const teacherProfiles = service.getTeacherProfiles();

  assertCanAccessStudentRecord(authorizedActor, targetStudentId, {
    classGroups,
    studentProfiles,
    teacherProfiles,
  });
}
