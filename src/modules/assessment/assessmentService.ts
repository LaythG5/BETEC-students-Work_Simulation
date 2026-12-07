import { z } from 'zod';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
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
  EvidenceService,
  evidenceService as defaultEvidenceService,
} from '@/src/modules/evidence';
import {
  computeBusinessAssessment,
  createInitialBusinessWorkspaceState,
} from '@/src/modules/simulations/business/businessRules';
import {
  computeItAssessment,
  createInitialItWorkspaceState,
} from '@/src/modules/simulations/it/itRules';
import {
  EngineSimulationState,
  SimulationRepository,
  simulationRepository as defaultSimRepository,
} from '@/src/modules/simulations/core';
import {
  LocalStorageAdapter,
  StorageAdapter,
  readValidatedStorage,
  writeValidatedStorage,
} from '@/src/services/storage/StorageAdapter';
import { SimulationStatus, SimulationTrack, User, UserRole } from '@/src/types';
import { AuthorizationError, DomainValidationError } from '@/src/utils/errors';
import {
  AssessmentAuditEntrySchema,
  TeacherAssessmentReviewRecordSchema,
} from './schemas';
import {
  AssessmentAuditEntry,
  AssessmentReviewStatus,
  BaselineCompetencyScore,
  EffectiveCompetencyBreakdownItem,
  ResolvedAssessmentView,
  ScoreAdjustmentRecord,
  StructuredAssessmentFeedback,
  StudentReleasedAssessmentDetail,
  TeacherAssessmentReviewRecord,
} from './types';

const ReviewMapSchema = z.record(
  z.string(),
  TeacherAssessmentReviewRecordSchema,
) as unknown as z.ZodType<Record<string, TeacherAssessmentReviewRecord>>;

const AuditListSchema = z.array(AssessmentAuditEntrySchema) as unknown as z.ZodType<
  AssessmentAuditEntry[]
>;

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const SEED_COMPETENCY_META: Readonly<
  Record<string, { readonly name: string; readonly weightPercent: number; readonly maxPoints: number }>
> = {
  'comp-bus-analysis': {
    name: 'Procurement & Variance Analysis',
    weightPercent: 50,
    maxPoints: 50,
  },
  'comp-bus-comms': {
    name: 'Executive Stakeholder Communication',
    weightPercent: 50,
    maxPoints: 50,
  },
  'comp-it-triage': {
    name: 'Incident Triage & Routing',
    weightPercent: 50,
    maxPoints: 50,
  },
  'comp-it-comms': {
    name: 'Technical Escalation Communication',
    weightPercent: 50,
    maxPoints: 50,
  },
};

function computeEffectiveTotal(
  originalCompetencies: Readonly<Record<string, BaselineCompetencyScore>>,
  adjustments: readonly ScoreAdjustmentRecord[],
): number {
  const latestByComp = new Map<string, ScoreAdjustmentRecord>();
  for (const adj of adjustments) {
    latestByComp.set(adj.competencyId, adj);
  }
  return Object.values(originalCompetencies).reduce((sum, item) => {
    const latest = latestByComp.get(item.competencyId);
    return sum + (latest ? latest.revisedCompetencyScore : item.originalScore);
  }, 0);
}

function buildDerivedStrengthsAndAreas(
  items: readonly EffectiveCompetencyBreakdownItem[],
): {
  readonly derivedStrengths: readonly string[];
  readonly derivedAreasForImprovement: readonly string[];
} {
  const strengths: string[] = [];
  const areas: string[] = [];

  for (const item of items) {
    const ratio = item.maxPoints > 0 ? item.effectiveScore / item.maxPoints : 0;
    if (ratio >= 0.8) {
      strengths.push(
        `${item.name} (${item.effectiveScore}/${item.maxPoints} pts)`,
      );
    } else if (ratio < 0.7) {
      areas.push(
        `${item.name} (${item.effectiveScore}/${item.maxPoints} pts — reinforce evidence quality)`,
      );
    }
  }

  return {
    derivedStrengths: strengths,
    derivedAreasForImprovement: areas,
  };
}

function resolveAssessmentView(
  record: TeacherAssessmentReviewRecord,
  isProvisional: boolean,
): ResolvedAssessmentView {
  const latestByComp = new Map<string, ScoreAdjustmentRecord>();
  for (const adj of record.adjustments) {
    latestByComp.set(adj.competencyId, adj);
  }

  const competencies: EffectiveCompetencyBreakdownItem[] = Object.values(
    record.originalCompetencyScores,
  ).map((base) => {
    const latestAdj = latestByComp.get(base.competencyId);
    const effectiveScore = latestAdj
      ? latestAdj.revisedCompetencyScore
      : base.originalScore;

    return {
      competencyId: base.competencyId,
      name: base.name,
      weightPercent: base.weightPercent,
      originalScore: base.originalScore,
      effectiveScore,
      maxPoints: base.maxPoints,
      wasAdjusted:
        latestAdj !== undefined && effectiveScore !== base.originalScore,
      latestAdjustment: latestAdj,
      evidenceSummary: base.evidenceSummary,
      supportingEvidenceIds: base.supportingEvidenceIds,
      competencyFeedback: record.feedback.competencyFeedback[base.competencyId],
    };
  });

  const effectiveTotalScore = computeEffectiveTotal(
    record.originalCompetencyScores,
    record.adjustments,
  );

  const { derivedStrengths, derivedAreasForImprovement } =
    buildDerivedStrengthsAndAreas(competencies);

  return {
    assessmentId: record.assessmentId,
    sessionId: record.sessionId,
    studentId: record.studentId,
    classGroupId: record.classGroupId,
    track: record.track,
    scenarioTitle: record.scenarioTitle,
    isProvisional,
    originalTotalScore: record.originalTotalScore,
    effectiveTotalScore,
    maxScore: record.maxScore,
    wasAdjusted:
      record.adjustments.length > 0 &&
      effectiveTotalScore !== record.originalTotalScore,
    reviewStatus: record.reviewStatus,
    evidenceInspected: record.evidenceInspected,
    scoreReleased: record.scoreReleased,
    evaluatedAt: record.evaluatedAt,
    reviewedAt: record.reviewedAt,
    reviewedByTeacherName: record.reviewedByTeacherName,
    releasedAt: record.releasedAt,
    competencies,
    adjustments: record.adjustments,
    feedback: record.feedback,
    derivedStrengths,
    derivedAreasForImprovement,
  };
}

/**
 * Manages deterministic automated assessment baselines, Teacher-in-the-Loop review
 * workflows, documented score adjustments, student feedback, and append-only audit logs.
 */
export class AssessmentReviewService {
  private readonly auth: AuthService;
  private readonly simRepo: SimulationRepository;
  private readonly evidence: EvidenceService;
  private readonly storage: StorageAdapter;

  constructor(
    auth: AuthService = defaultAuthService,
    simRepo: SimulationRepository = defaultSimRepository,
    evidence: EvidenceService = defaultEvidenceService,
    storage: StorageAdapter = new LocalStorageAdapter(),
  ) {
    this.auth = auth;
    this.simRepo = simRepo;
    this.evidence = evidence;
    this.storage = storage;
  }

  private loadReviewMap(): Record<string, TeacherAssessmentReviewRecord> {
    const map = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.ASSESSMENT_REVIEWS,
      ReviewMapSchema,
    );
    return map ? { ...map } : {};
  }

  private saveReviewRecord(
    record: TeacherAssessmentReviewRecord,
  ): TeacherAssessmentReviewRecord {
    const map = this.loadReviewMap();
    const nextMap: Record<string, TeacherAssessmentReviewRecord> = {
      ...map,
      [record.sessionId]: record,
    };
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.ASSESSMENT_REVIEWS,
      ReviewMapSchema,
      nextMap,
    );
    return record;
  }

  private appendAuditEntry(
    entry: Omit<AssessmentAuditEntry, 'id' | 'timestamp'>,
  ): AssessmentAuditEntry {
    const existing =
      readValidatedStorage(
        this.storage,
        STORAGE_KEYS.ASSESSMENT_AUDIT_LOG,
        AuditListSchema,
      ) ?? [];

    const nextEntry: AssessmentAuditEntry = {
      ...entry,
      id: generateId('aud-rev'),
      timestamp: new Date().toISOString(),
    };

    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.ASSESSMENT_AUDIT_LOG,
      AuditListSchema,
      [...existing, nextEntry],
    );

    return nextEntry;
  }

  private assertAuthorizedTeacherForStudent(
    actor: User | null,
    studentId: string,
    attemptedAction: string,
    sessionId: string,
    assessmentId: string,
  ): User {
    if (!actor) {
      throw new AuthorizationError('Authentication is required.');
    }

    if (actor.role !== UserRole.Teacher) {
      this.appendAuditEntry({
        assessmentId,
        sessionId,
        studentId,
        whoId: actor.id,
        whoName: actor.displayName,
        whoRole: actor.role,
        action: 'ACCESS_DENIED',
        whatChanged: attemptedAction,
        previousValue: 'unauthorized_role',
        newValue: 'denied',
        reason: `Only assigned instructors may perform ${attemptedAction}.`,
      });
      throw new AuthorizationError(
        'Only assigned instructors may perform assessment reviews or score adjustments.',
      );
    }

    try {
      assertHasRole(actor, [UserRole.Teacher]);
      assertCanAccessStudentRecord(actor, studentId, {
        classGroups: this.auth.getClassGroups(),
        studentProfiles: this.auth.getStudentProfiles(),
        teacherProfiles: this.auth.getTeacherProfiles(),
      });
    } catch (err) {
      this.appendAuditEntry({
        assessmentId,
        sessionId,
        studentId,
        whoId: actor.id,
        whoName: actor.displayName,
        whoRole: actor.role,
        action: 'ACCESS_DENIED',
        whatChanged: attemptedAction,
        previousValue: 'unassigned_class',
        newValue: 'denied',
        reason: 'Instructor is not assigned to this student cohort.',
      });
      throw err;
    }

    return actor;
  }

  /**
   * Computes a deterministic baseline assessment record for a live engine session
   * without mutating any persisted records.
   */
  private computeBaselineFromEngineSession(
    engineSession: EngineSimulationState,
  ): TeacherAssessmentReviewRecord {
    const evidenceIds = engineSession.evidence.map((e) => e.id);

    if (engineSession.track === SimulationTrack.IT) {
      const itWs =
        this.evidence.getItWorkspaceSnapshot(engineSession.sessionId) ??
        createInitialItWorkspaceState(engineSession.sessionId);
      const breakdown = computeItAssessment(itWs, engineSession);
      const originalCompetencyScores: Record<string, BaselineCompetencyScore> = {};

      for (const [compId, comp] of Object.entries(breakdown.competencies)) {
        const relevantEv = engineSession.evidence
          .filter(
            (ev) =>
              ev.summary.toLowerCase().includes(comp.name.split(' ')[0]!.toLowerCase()) ||
              (compId === 'crit-it-tech' &&
                (ev.artifactType === 'log' || ev.summary.includes('IT-001'))) ||
              (compId === 'crit-it-diag' &&
                (ev.summary.includes('IT-002') || ev.summary.includes('grouped'))) ||
              (compId === 'crit-it-comms' && ev.artifactType === 'message') ||
              (compId === 'crit-it-docs' && ev.artifactType === 'document') ||
              (compId === 'crit-it-judg' && ev.summary.includes('IT-003')),
          )
          .map((ev) => ev.id);

        originalCompetencyScores[compId] = {
          competencyId: compId,
          name: comp.name,
          weightPercent: comp.weightPercent,
          originalScore: comp.score,
          maxPoints: comp.maxPoints,
          evidenceSummary: `Deterministic rubric evaluation from ${relevantEv.length > 0 ? relevantEv.length : evidenceIds.length} recorded IT support evidence item(s) and workspace actions.`,
          supportingEvidenceIds:
            relevantEv.length > 0 ? relevantEv : evidenceIds.slice(0, 3),
        };
      }

      return {
        assessmentId: `asm-${engineSession.sessionId}`,
        sessionId: engineSession.sessionId,
        studentId: engineSession.studentId,
        classGroupId: engineSession.classGroupId,
        track: engineSession.track,
        scenarioTitle: engineSession.scenarioTitle,
        originalTotalScore: breakdown.totalScore,
        maxScore: breakdown.maxScore,
        originalCompetencyScores,
        evaluatedAt: engineSession.submittedAt ?? engineSession.updatedAt,
        reviewStatus: AssessmentReviewStatus.NOT_REVIEWED,
        evidenceInspected: false,
        adjustments: [],
        feedback: {
          generalFeedback: '',
          strengths: [],
          improvementRecommendations: [],
          taskFeedback: {},
          competencyFeedback: {},
        },
        scoreReleased: engineSession.scoreReleased,
      };
    }

    const busWs =
      this.evidence.getBusinessWorkspaceSnapshot(engineSession.sessionId) ??
      createInitialBusinessWorkspaceState(engineSession.sessionId);
    const breakdown = computeBusinessAssessment(busWs, engineSession);
    const originalCompetencyScores: Record<string, BaselineCompetencyScore> = {};

    for (const [compId, comp] of Object.entries(breakdown.competencies)) {
      const relevantEv = engineSession.evidence
        .filter(
          (ev) =>
            (compId === 'crit-bus-fin' && ev.summary.includes('BUS-001')) ||
            (compId === 'crit-bus-sheet' && ev.summary.toLowerCase().includes('spreadsheet')) ||
            (compId === 'crit-bus-inv' &&
              (ev.summary.includes('BUS-003') || ev.summary.includes('Proposal'))) ||
            (compId === 'crit-bus-comm' && ev.artifactType === 'message') ||
            (compId === 'crit-bus-dec' && ev.artifactType === 'decision'),
        )
        .map((ev) => ev.id);

      originalCompetencyScores[compId] = {
        competencyId: compId,
        name: comp.name,
        weightPercent: comp.weightPercent,
        originalScore: comp.score,
        maxPoints: comp.maxPoints,
        evidenceSummary: `Deterministic rubric evaluation from ${relevantEv.length > 0 ? relevantEv.length : evidenceIds.length} Business Operations deliverable(s) and formula validations.`,
        supportingEvidenceIds:
          relevantEv.length > 0 ? relevantEv : evidenceIds.slice(0, 3),
      };
    }

    return {
      assessmentId: `asm-${engineSession.sessionId}`,
      sessionId: engineSession.sessionId,
      studentId: engineSession.studentId,
      classGroupId: engineSession.classGroupId,
      track: engineSession.track,
      scenarioTitle: engineSession.scenarioTitle,
      originalTotalScore: breakdown.totalScore,
      maxScore: breakdown.maxScore,
      originalCompetencyScores,
      evaluatedAt: engineSession.submittedAt ?? engineSession.updatedAt,
      reviewStatus: AssessmentReviewStatus.NOT_REVIEWED,
      evidenceInspected: false,
      adjustments: [],
      feedback: {
        generalFeedback: '',
        strengths: [],
        improvementRecommendations: [],
        taskFeedback: {},
        competencyFeedback: {},
      },
      scoreReleased: engineSession.scoreReleased,
    };
  }

  private buildRecordFromSeed(
    sessionId: string,
  ): TeacherAssessmentReviewRecord | null {
    const seedSession = SEED_SIMULATION_SESSIONS.find((s) => s.id === sessionId);
    const seedAssessment = SEED_ASSESSMENTS.find((a) => a.sessionId === sessionId);
    if (!seedSession || !seedAssessment) {
      return null;
    }

    const seedFeedback = SEED_FEEDBACK.find(
      (fb) => fb.assessmentId === seedAssessment.id,
    );
    const seedEvidenceIds = SEED_EVIDENCE_RECORDS.filter(
      (ev) => ev.sessionId === sessionId,
    ).map((ev) => ev.id);

    const originalCompetencyScores: Record<string, BaselineCompetencyScore> = {};
    for (const [compId, score] of Object.entries(seedAssessment.competencyScores)) {
      const meta = SEED_COMPETENCY_META[compId] ?? {
        name: compId,
        weightPercent: 50,
        maxPoints: 50,
      };
      originalCompetencyScores[compId] = {
        competencyId: compId,
        name: meta.name,
        weightPercent: meta.weightPercent,
        originalScore: score,
        maxPoints: meta.maxPoints,
        evidenceSummary: `Evaluated from historical ${seedSession.scenarioTitle} submission evidence.`,
        supportingEvidenceIds: seedEvidenceIds,
      };
    }

    const evaluator = this.auth
      .getUsers()
      .find((u) => u.id === seedAssessment.evaluatorId);

    const isReleased = seedAssessment.scoreReleased === true;

    return {
      assessmentId: seedAssessment.id,
      sessionId: seedSession.id,
      studentId: seedSession.studentId,
      classGroupId: seedSession.classGroupId,
      track: seedSession.track,
      scenarioTitle: seedSession.scenarioTitle,
      originalTotalScore: seedAssessment.totalScore,
      maxScore: seedAssessment.maxScore,
      originalCompetencyScores,
      evaluatedAt: seedAssessment.evaluatedAt,
      reviewStatus: isReleased
        ? AssessmentReviewStatus.REVIEWED
        : AssessmentReviewStatus.NOT_REVIEWED,
      evidenceInspected: isReleased,
      reviewedByTeacherId: isReleased ? seedAssessment.evaluatorId : undefined,
      reviewedByTeacherName: isReleased ? evaluator?.displayName : undefined,
      reviewedAt: isReleased ? seedAssessment.evaluatedAt : undefined,
      adjustments: [],
      feedback: seedFeedback
        ? {
            generalFeedback: seedFeedback.summary,
            strengths: [...seedFeedback.strengths],
            improvementRecommendations: [...seedFeedback.growthAreas],
            taskFeedback: {},
            competencyFeedback: {},
            authorId: seedFeedback.authorId,
            authorName: evaluator?.displayName,
            updatedAt: seedFeedback.createdAt,
          }
        : {
            generalFeedback: '',
            strengths: [],
            improvementRecommendations: [],
            taskFeedback: {},
            competencyFeedback: {},
          },
      scoreReleased: isReleased,
      releasedAt: isReleased ? seedAssessment.evaluatedAt : undefined,
      releasedByTeacherId: isReleased ? seedAssessment.evaluatorId : undefined,
    };
  }

  /**
   * Resolves (or initializes on finalized submission) the assessment record for a session.
   * For active in-progress sessions, returns provisional automated metrics without locking the final baseline.
   */
  public getOrComputeAssessmentForSession(
    actor: User | null,
    sessionId: string,
  ): ResolvedAssessmentView | null {
    const authorizedActor = assertHasRole(actor, [
      UserRole.Student,
      UserRole.Teacher,
      UserRole.Admin,
    ]);

    const engineSessions = this.simRepo.loadAllSessions();
    const engineSession = engineSessions[sessionId];

    if (engineSession) {
      assertCanAccessStudentRecord(authorizedActor, engineSession.studentId, {
        classGroups: this.auth.getClassGroups(),
        studentProfiles: this.auth.getStudentProfiles(),
        teacherProfiles: this.auth.getTeacherProfiles(),
      });

      const isFinalized =
        engineSession.status === SimulationStatus.Completed ||
        engineSession.status === SimulationStatus.Submitted ||
        engineSession.status === SimulationStatus.Assessed;

      const existing = this.loadReviewMap()[sessionId];
      if (existing) {
        if (
          authorizedActor.role === UserRole.Student &&
          !existing.scoreReleased
        ) {
          return null;
        }
        return resolveAssessmentView(existing, !isFinalized);
      }

      if (authorizedActor.role === UserRole.Student) {
        return null;
      }

      const baseline = this.computeBaselineFromEngineSession(engineSession);
      if (isFinalized) {
        // Persist permanent original automated baseline once the session completes/submits.
        this.saveReviewRecord(baseline);
      }
      return resolveAssessmentView(baseline, !isFinalized);
    }

    const seedSession = SEED_SIMULATION_SESSIONS.find((s) => s.id === sessionId);
    if (!seedSession) {
      return null;
    }

    assertCanAccessStudentRecord(authorizedActor, seedSession.studentId, {
      classGroups: this.auth.getClassGroups(),
      studentProfiles: this.auth.getStudentProfiles(),
      teacherProfiles: this.auth.getTeacherProfiles(),
    });

    const existing = this.loadReviewMap()[sessionId];
    const record = existing ?? this.buildRecordFromSeed(sessionId);
    if (!record) {
      return null;
    }

    if (authorizedActor.role === UserRole.Student && !record.scoreReleased) {
      return null;
    }

    return resolveAssessmentView(record, false);
  }

  private ensureMutableReviewRecord(
    sessionId: string,
  ): TeacherAssessmentReviewRecord {
    const existing = this.loadReviewMap()[sessionId];
    if (existing) {
      return existing;
    }

    const engineSession = this.simRepo.loadAllSessions()[sessionId];
    if (engineSession) {
      if (
        engineSession.status !== SimulationStatus.Completed &&
        engineSession.status !== SimulationStatus.Submitted &&
        engineSession.status !== SimulationStatus.Assessed
      ) {
        throw new DomainValidationError(
          'Final assessment review requires the student simulation to be completed or submitted.',
        );
      }
      const baseline = this.computeBaselineFromEngineSession(engineSession);
      return this.saveReviewRecord(baseline);
    }

    const fromSeed = this.buildRecordFromSeed(sessionId);
    if (fromSeed) {
      return this.saveReviewRecord(fromSeed);
    }

    throw new DomainValidationError(
      'Assessment record could not be located for this session.',
    );
  }

  /**
   * Transitions a NOT_REVIEWED assessment into UNDER_REVIEW when a teacher opens review.
   */
  public beginReview(
    actor: User | null,
    sessionId: string,
  ): ResolvedAssessmentView {
    const record = this.ensureMutableReviewRecord(sessionId);
    const teacher = this.assertAuthorizedTeacherForStudent(
      actor,
      record.studentId,
      'begin_assessment_review',
      record.sessionId,
      record.assessmentId,
    );

    if (record.reviewStatus === AssessmentReviewStatus.NOT_REVIEWED) {
      const updated = this.saveReviewRecord({
        ...record,
        reviewStatus: AssessmentReviewStatus.UNDER_REVIEW,
      });

      this.appendAuditEntry({
        assessmentId: record.assessmentId,
        sessionId: record.sessionId,
        studentId: record.studentId,
        whoId: teacher.id,
        whoName: teacher.displayName,
        whoRole: teacher.role,
        action: 'REVIEW_STARTED',
        whatChanged: 'reviewStatus',
        previousValue: AssessmentReviewStatus.NOT_REVIEWED,
        newValue: AssessmentReviewStatus.UNDER_REVIEW,
        reason: 'Instructor opened assessment for evidence verification.',
      });

      return resolveAssessmentView(updated, false);
    }

    return resolveAssessmentView(record, false);
  }

  /**
   * Records that an authorized teacher inspected supporting student evidence.
   * Required before score adjustments or final review sign-off.
   */
  public markEvidenceInspected(
    actor: User | null,
    sessionId: string,
    sectionInspected: string = 'Submission evidence & deliverables',
  ): ResolvedAssessmentView {
    const record = this.ensureMutableReviewRecord(sessionId);
    const teacher = this.assertAuthorizedTeacherForStudent(
      actor,
      record.studentId,
      'inspect_evidence',
      record.sessionId,
      record.assessmentId,
    );

    const nextStatus =
      record.reviewStatus === AssessmentReviewStatus.NOT_REVIEWED
        ? AssessmentReviewStatus.UNDER_REVIEW
        : record.reviewStatus;

    if (!record.evidenceInspected || nextStatus !== record.reviewStatus) {
      const updated = this.saveReviewRecord({
        ...record,
        evidenceInspected: true,
        reviewStatus: nextStatus,
      });

      this.appendAuditEntry({
        assessmentId: record.assessmentId,
        sessionId: record.sessionId,
        studentId: record.studentId,
        whoId: teacher.id,
        whoName: teacher.displayName,
        whoRole: teacher.role,
        action: 'EVIDENCE_INSPECTED',
        whatChanged: 'evidenceInspected',
        previousValue: String(record.evidenceInspected),
        newValue: 'true',
        reason: `Instructor inspected: ${sectionInspected}`,
      });

      return resolveAssessmentView(updated, false);
    }

    return resolveAssessmentView(record, false);
  }

  /**
   * Saves structured teacher feedback (general, strengths, improvements, task-specific, competency-specific).
   */
  public saveFeedback(
    actor: User | null,
    params: {
      readonly sessionId: string;
      readonly generalFeedback: string;
      readonly strengths: readonly string[];
      readonly improvementRecommendations: readonly string[];
      readonly taskFeedback?: Readonly<Record<string, string>>;
      readonly competencyFeedback?: Readonly<Record<string, string>>;
    },
  ): ResolvedAssessmentView {
    const record = this.ensureMutableReviewRecord(params.sessionId);
    const teacher = this.assertAuthorizedTeacherForStudent(
      actor,
      record.studentId,
      'save_assessment_feedback',
      record.sessionId,
      record.assessmentId,
    );

    const trimmedGeneral = params.generalFeedback.trim();
    const cleanedStrengths = params.strengths
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanedImprovements = params.improvementRecommendations
      .map((s) => s.trim())
      .filter(Boolean);

    const cleanedTaskFeedback: Record<string, string> = {};
    for (const [k, v] of Object.entries(params.taskFeedback ?? {})) {
      if (v.trim()) cleanedTaskFeedback[k] = v.trim();
    }

    const cleanedCompFeedback: Record<string, string> = {};
    for (const [k, v] of Object.entries(params.competencyFeedback ?? {})) {
      if (v.trim()) cleanedCompFeedback[k] = v.trim();
    }

    if (
      !trimmedGeneral &&
      cleanedStrengths.length === 0 &&
      cleanedImprovements.length === 0 &&
      Object.keys(cleanedTaskFeedback).length === 0 &&
      Object.keys(cleanedCompFeedback).length === 0
    ) {
      throw new DomainValidationError(
        'Enter general feedback, strengths, recommendations, or competency/task notes before saving.',
      );
    }

    const nowIso = new Date().toISOString();
    const nextStatus =
      record.reviewStatus === AssessmentReviewStatus.NOT_REVIEWED
        ? AssessmentReviewStatus.UNDER_REVIEW
        : record.reviewStatus;

    const updated = this.saveReviewRecord({
      ...record,
      reviewStatus: nextStatus,
      feedback: {
        generalFeedback: trimmedGeneral,
        strengths: cleanedStrengths,
        improvementRecommendations: cleanedImprovements,
        taskFeedback: cleanedTaskFeedback,
        competencyFeedback: cleanedCompFeedback,
        authorId: teacher.id,
        authorName: teacher.displayName,
        updatedAt: nowIso,
      },
    });

    this.appendAuditEntry({
      assessmentId: record.assessmentId,
      sessionId: record.sessionId,
      studentId: record.studentId,
      whoId: teacher.id,
      whoName: teacher.displayName,
      whoRole: teacher.role,
      action: 'FEEDBACK_SAVED',
      whatChanged: 'feedback',
      previousValue: record.feedback.generalFeedback || '(none)',
      newValue:
        trimmedGeneral ||
        `${cleanedStrengths.length} strengths, ${cleanedImprovements.length} recommendations`,
      reason: 'Instructor updated assessment coaching feedback.',
    });

    return resolveAssessmentView(updated, false);
  }

  /**
   * Marks an assessment as REVIEWED once evidence has been inspected.
   * Preserves ADJUSTED state if documented adjustments already exist.
   */
  public markAsReviewed(
    actor: User | null,
    sessionId: string,
  ): ResolvedAssessmentView {
    const record = this.ensureMutableReviewRecord(sessionId);
    const teacher = this.assertAuthorizedTeacherForStudent(
      actor,
      record.studentId,
      'mark_assessment_reviewed',
      record.sessionId,
      record.assessmentId,
    );

    if (!record.evidenceInspected) {
      throw new DomainValidationError(
        'Inspect supporting student evidence before marking this assessment as reviewed.',
      );
    }

    const nextStatus =
      record.adjustments.length > 0
        ? AssessmentReviewStatus.ADJUSTED
        : AssessmentReviewStatus.REVIEWED;

    const nowIso = new Date().toISOString();
    const updated = this.saveReviewRecord({
      ...record,
      reviewStatus: nextStatus,
      reviewedByTeacherId: teacher.id,
      reviewedByTeacherName: teacher.displayName,
      reviewedAt: nowIso,
    });

    this.appendAuditEntry({
      assessmentId: record.assessmentId,
      sessionId: record.sessionId,
      studentId: record.studentId,
      whoId: teacher.id,
      whoName: teacher.displayName,
      whoRole: teacher.role,
      action: 'MARKED_REVIEWED',
      whatChanged: 'reviewStatus',
      previousValue: record.reviewStatus,
      newValue: nextStatus,
      reason: 'Instructor completed evidence review sign-off.',
    });

    return resolveAssessmentView(updated, false);
  }

  /**
   * Creates an immutable, documented competency score adjustment after evidence inspection.
   * Permanently preserves original automated scores and appends to the audit log.
   */
  public adjustCompetencyScore(
    actor: User | null,
    params: {
      readonly sessionId: string;
      readonly competencyId: string;
      readonly revisedScore: number;
      readonly reason: string;
      readonly supportingExplanation: string;
    },
  ): ResolvedAssessmentView {
    const record = this.ensureMutableReviewRecord(params.sessionId);
    const teacher = this.assertAuthorizedTeacherForStudent(
      actor,
      record.studentId,
      'adjust_competency_score',
      record.sessionId,
      record.assessmentId,
    );

    if (!record.evidenceInspected) {
      throw new DomainValidationError(
        'You must inspect the student’s supporting evidence before adjusting any competency score.',
      );
    }

    const baseComp = record.originalCompetencyScores[params.competencyId];
    if (!baseComp) {
      throw new DomainValidationError(
        'Selected competency does not exist on this assessment.',
      );
    }

    if (
      !Number.isFinite(params.revisedScore) ||
      params.revisedScore < 0 ||
      params.revisedScore > baseComp.maxPoints
    ) {
      throw new DomainValidationError(
        `Revised score for ${baseComp.name} must be between 0 and ${baseComp.maxPoints}.`,
      );
    }

    const cleanReason = params.reason.trim();
    const cleanExplanation = params.supportingExplanation.trim();

    if (cleanReason.length < 10) {
      throw new DomainValidationError(
        'A mandatory adjustment reason (minimum 10 characters) is required.',
      );
    }
    if (cleanExplanation.length < 15) {
      throw new DomainValidationError(
        'A supporting explanation referencing student evidence (minimum 15 characters) is required.',
      );
    }

    const roundedScore = Math.round(params.revisedScore);
    const prevEffectiveTotal = computeEffectiveTotal(
      record.originalCompetencyScores,
      record.adjustments,
    );
    const prevCompEffective =
      record.adjustments
        .filter((a) => a.competencyId === params.competencyId)
        .at(-1)?.revisedCompetencyScore ?? baseComp.originalScore;

    const nowIso = new Date().toISOString();
    const pendingAdjustment: ScoreAdjustmentRecord = {
      id: generateId('adj'),
      assessmentId: record.assessmentId,
      sessionId: record.sessionId,
      competencyId: baseComp.competencyId,
      competencyName: baseComp.name,
      originalCompetencyScore: baseComp.originalScore,
      revisedCompetencyScore: roundedScore,
      originalTotalScore: record.originalTotalScore,
      revisedTotalScore: prevEffectiveTotal,
      teacherId: teacher.id,
      teacherName: teacher.displayName,
      timestamp: nowIso,
      reason: cleanReason,
      supportingExplanation: cleanExplanation,
    };

    const nextAdjustments = [...record.adjustments, pendingAdjustment];
    const nextTotal = computeEffectiveTotal(
      record.originalCompetencyScores,
      nextAdjustments,
    );

    const finalizedAdjustment: ScoreAdjustmentRecord = {
      ...pendingAdjustment,
      revisedTotalScore: nextTotal,
    };
    const finalAdjustments = [...record.adjustments, finalizedAdjustment];

    // CRITICAL: originalTotalScore & originalCompetencyScores are never mutated!
    const updated = this.saveReviewRecord({
      ...record,
      reviewStatus: AssessmentReviewStatus.ADJUSTED,
      reviewedByTeacherId: teacher.id,
      reviewedByTeacherName: teacher.displayName,
      reviewedAt: nowIso,
      adjustments: finalAdjustments,
    });

    this.appendAuditEntry({
      assessmentId: record.assessmentId,
      sessionId: record.sessionId,
      studentId: record.studentId,
      whoId: teacher.id,
      whoName: teacher.displayName,
      whoRole: teacher.role,
      action: 'SCORE_ADJUSTED',
      whatChanged: `${baseComp.name} (Total: ${record.originalTotalScore} orig)`,
      previousValue: `${prevCompEffective}/${baseComp.maxPoints} (Total ${prevEffectiveTotal}/${record.maxScore})`,
      newValue: `${roundedScore}/${baseComp.maxPoints} (Total ${nextTotal}/${record.maxScore})`,
      reason: `${cleanReason} — ${cleanExplanation}`,
    });

    return resolveAssessmentView(updated, false);
  }

  /**
   * Releases a reviewed or adjusted assessment so the student sees scores, feedback,
   * and transparent adjustment explanations.
   */
  public releaseAssessmentToStudent(
    actor: User | null,
    sessionId: string,
  ): ResolvedAssessmentView {
    const record = this.ensureMutableReviewRecord(sessionId);
    const teacher = this.assertAuthorizedTeacherForStudent(
      actor,
      record.studentId,
      'release_assessment',
      record.sessionId,
      record.assessmentId,
    );

    if (
      record.reviewStatus !== AssessmentReviewStatus.REVIEWED &&
      record.reviewStatus !== AssessmentReviewStatus.ADJUSTED
    ) {
      throw new DomainValidationError(
        'Complete evidence review (or documented adjustment) before releasing results to the student.',
      );
    }

    const nowIso = new Date().toISOString();
    const updated = this.saveReviewRecord({
      ...record,
      scoreReleased: true,
      releasedAt: nowIso,
      releasedByTeacherId: teacher.id,
    });

    // Propagate release visibility flag to engine session without modifying action history.
    const engineSession = this.simRepo.loadAllSessions()[sessionId];
    if (engineSession && !engineSession.scoreReleased) {
      this.simRepo.saveSession({
        ...engineSession,
        scoreReleased: true,
        status: SimulationStatus.Assessed,
        updatedAt: nowIso,
      });
    }

    this.appendAuditEntry({
      assessmentId: record.assessmentId,
      sessionId: record.sessionId,
      studentId: record.studentId,
      whoId: teacher.id,
      whoName: teacher.displayName,
      whoRole: teacher.role,
      action: 'ASSESSMENT_RELEASED',
      whatChanged: 'scoreReleased',
      previousValue: String(record.scoreReleased),
      newValue: 'true',
      reason: 'Instructor released reviewed assessment results to student.',
    });

    return resolveAssessmentView(updated, false);
  }

  /**
   * Returns append-only audit trail entries for a session (authorized teachers/admins only).
   */
  public getAuditLogForSession(
    actor: User | null,
    sessionId: string,
  ): readonly AssessmentAuditEntry[] {
    const authorized = assertHasRole(actor, [UserRole.Teacher, UserRole.Admin]);
    const record =
      this.loadReviewMap()[sessionId] ?? this.buildRecordFromSeed(sessionId);
    const engineSession = this.simRepo.loadAllSessions()[sessionId];
    const studentId = record?.studentId ?? engineSession?.studentId;

    if (!studentId) {
      return [];
    }

    assertCanAccessStudentRecord(authorized, studentId, {
      classGroups: this.auth.getClassGroups(),
      studentProfiles: this.auth.getStudentProfiles(),
      teacherProfiles: this.auth.getTeacherProfiles(),
    });

    const all =
      readValidatedStorage(
        this.storage,
        STORAGE_KEYS.ASSESSMENT_AUDIT_LOG,
        AuditListSchema,
      ) ?? [];

    return all
      .filter((entry) => entry.sessionId === sessionId)
      .slice()
      .reverse();
  }

  /**
   * Returns student-visible transparency data ONLY after release.
   * Pre-release assessments return null for student actors.
   */
  public getStudentTransparencyView(
    actor: User | null,
    studentId: string,
    sessionId: string,
  ): StudentReleasedAssessmentDetail | null {
    const resolved = this.getOrComputeAssessmentForSession(actor, sessionId);
    if (!resolved || resolved.studentId !== studentId || !resolved.scoreReleased) {
      return null;
    }

    return {
      assessmentId: resolved.assessmentId,
      sessionId: resolved.sessionId,
      track: resolved.track,
      scenarioTitle: resolved.scenarioTitle,
      originalTotalScore: resolved.originalTotalScore,
      finalTotalScore: resolved.effectiveTotalScore,
      maxScore: resolved.maxScore,
      wasAdjusted: resolved.wasAdjusted,
      adjustments: resolved.adjustments,
      feedback: resolved.feedback,
      competencies: resolved.competencies,
      releasedAt: resolved.releasedAt,
    };
  }
}

/**
 * Default singleton AssessmentReviewService backed by LocalStorageAdapter.
 */
export const assessmentReviewService = new AssessmentReviewService();
