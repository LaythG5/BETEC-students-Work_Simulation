import { SimulationTrack, UserRole } from '@/src/types';

/**
 * Mandatory review lifecycle states for the WORKSIM Teacher in the Loop workflow.
 */
export enum AssessmentReviewStatus {
  NOT_REVIEWED = 'NOT_REVIEWED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  REVIEWED = 'REVIEWED',
  ADJUSTED = 'ADJUSTED',
}

/**
 * Immutable baseline competency evaluation computed deterministically from student evidence.
 */
export interface BaselineCompetencyScore {
  readonly competencyId: string;
  readonly name: string;
  readonly weightPercent: number;
  readonly originalScore: number;
  readonly maxPoints: number;
  readonly evidenceSummary: string;
  readonly supportingEvidenceIds: readonly string[];
}

/**
 * Documented score adjustment record created only after evidence inspection.
 * Never overwrites the original automated score.
 */
export interface ScoreAdjustmentRecord {
  readonly id: string;
  readonly assessmentId: string;
  readonly sessionId: string;
  readonly competencyId: string;
  readonly competencyName: string;
  readonly originalCompetencyScore: number;
  readonly revisedCompetencyScore: number;
  readonly originalTotalScore: number;
  readonly revisedTotalScore: number;
  readonly teacherId: string;
  readonly teacherName: string;
  readonly timestamp: string;
  readonly reason: string;
  readonly supportingExplanation: string;
}

/**
 * Structured multi-dimensional instructor feedback attached to an assessment.
 */
export interface StructuredAssessmentFeedback {
  readonly generalFeedback: string;
  readonly strengths: readonly string[];
  readonly improvementRecommendations: readonly string[];
  readonly taskFeedback: Readonly<Record<string, string>>;
  readonly competencyFeedback: Readonly<Record<string, string>>;
  readonly authorId?: string;
  readonly authorName?: string;
  readonly updatedAt?: string;
}

/**
 * Persisted assessment review record storing permanent automated baselines alongside
 * teacher review progress, structured feedback, adjustment ledger, and release state.
 */
export interface TeacherAssessmentReviewRecord {
  readonly assessmentId: string;
  readonly sessionId: string;
  readonly studentId: string;
  readonly classGroupId: string;
  readonly track: SimulationTrack;
  readonly scenarioTitle: string;
  readonly originalTotalScore: number;
  readonly maxScore: number;
  readonly originalCompetencyScores: Readonly<Record<string, BaselineCompetencyScore>>;
  readonly evaluatedAt: string;
  readonly reviewStatus: AssessmentReviewStatus;
  readonly evidenceInspected: boolean;
  readonly reviewedByTeacherId?: string;
  readonly reviewedByTeacherName?: string;
  readonly reviewedAt?: string;
  readonly adjustments: readonly ScoreAdjustmentRecord[];
  readonly feedback: StructuredAssessmentFeedback;
  readonly scoreReleased: boolean;
  readonly releasedAt?: string;
  readonly releasedByTeacherId?: string;
}

/**
 * Append-only audit trail entry recording review, feedback, score adjustment, and release actions.
 */
export interface AssessmentAuditEntry {
  readonly id: string;
  readonly assessmentId: string;
  readonly sessionId: string;
  readonly studentId: string;
  readonly whoId: string;
  readonly whoName: string;
  readonly whoRole: UserRole;
  readonly action:
    | 'REVIEW_STARTED'
    | 'EVIDENCE_INSPECTED'
    | 'FEEDBACK_SAVED'
    | 'MARKED_REVIEWED'
    | 'SCORE_ADJUSTED'
    | 'ASSESSMENT_RELEASED'
    | 'ACCESS_DENIED';
  readonly whatChanged: string;
  readonly previousValue: string;
  readonly newValue: string;
  readonly reason: string;
  readonly timestamp: string;
}

/**
 * Effective competency breakdown item combining permanent original scores and any documented adjustment.
 */
export interface EffectiveCompetencyBreakdownItem {
  readonly competencyId: string;
  readonly name: string;
  readonly weightPercent: number;
  readonly originalScore: number;
  readonly effectiveScore: number;
  readonly maxPoints: number;
  readonly wasAdjusted: boolean;
  readonly latestAdjustment?: ScoreAdjustmentRecord;
  readonly evidenceSummary: string;
  readonly supportingEvidenceIds: readonly string[];
  readonly competencyFeedback?: string;
}

/**
 * Derived assessment view exposed to authorized instructors and (when released) students.
 */
export interface ResolvedAssessmentView {
  readonly assessmentId: string;
  readonly sessionId: string;
  readonly studentId: string;
  readonly classGroupId: string;
  readonly track: SimulationTrack;
  readonly scenarioTitle: string;
  readonly isProvisional: boolean;
  readonly originalTotalScore: number;
  readonly effectiveTotalScore: number;
  readonly maxScore: number;
  readonly wasAdjusted: boolean;
  readonly reviewStatus: AssessmentReviewStatus;
  readonly evidenceInspected: boolean;
  readonly scoreReleased: boolean;
  readonly evaluatedAt: string;
  readonly reviewedAt?: string;
  readonly reviewedByTeacherName?: string;
  readonly releasedAt?: string;
  readonly competencies: readonly EffectiveCompetencyBreakdownItem[];
  readonly adjustments: readonly ScoreAdjustmentRecord[];
  readonly feedback: StructuredAssessmentFeedback;
  readonly derivedStrengths: readonly string[];
  readonly derivedAreasForImprovement: readonly string[];
}

/**
 * Student-facing released assessment transparency view exposed only after instructor release.
 */
export interface StudentReleasedAssessmentDetail {
  readonly assessmentId: string;
  readonly sessionId: string;
  readonly track: SimulationTrack;
  readonly scenarioTitle: string;
  readonly originalTotalScore: number;
  readonly finalTotalScore: number;
  readonly maxScore: number;
  readonly wasAdjusted: boolean;
  readonly adjustments: readonly ScoreAdjustmentRecord[];
  readonly feedback: StructuredAssessmentFeedback;
  readonly competencies: readonly EffectiveCompetencyBreakdownItem[];
  readonly releasedAt?: string;
}
