import { z } from 'zod';
import { SimulationTrackSchema, UserRoleSchema } from '@/src/modules/auth/schemas';
import { AssessmentReviewStatus } from './types';

/**
 * Zod schema validating AssessmentReviewStatus enum values.
 */
export const AssessmentReviewStatusSchema = z.nativeEnum(AssessmentReviewStatus);

/**
 * Zod schema validating immutable baseline competency score items.
 */
export const BaselineCompetencyScoreSchema = z.object({
  competencyId: z.string().min(1),
  name: z.string().min(1),
  weightPercent: z.number().min(0).max(100),
  originalScore: z.number().min(0),
  maxPoints: z.number().positive(),
  evidenceSummary: z.string().min(1),
  supportingEvidenceIds: z.array(z.string()),
});

/**
 * Zod schema validating documented score adjustments.
 */
export const ScoreAdjustmentRecordSchema = z.object({
  id: z.string().min(1),
  assessmentId: z.string().min(1),
  sessionId: z.string().min(1),
  competencyId: z.string().min(1),
  competencyName: z.string().min(1),
  originalCompetencyScore: z.number().min(0),
  revisedCompetencyScore: z.number().min(0),
  originalTotalScore: z.number().min(0),
  revisedTotalScore: z.number().min(0),
  teacherId: z.string().min(1),
  teacherName: z.string().min(1),
  timestamp: z.string().min(1),
  reason: z.string().min(10),
  supportingExplanation: z.string().min(15),
});

/**
 * Zod schema validating structured feedback records.
 */
export const StructuredAssessmentFeedbackSchema = z.object({
  generalFeedback: z.string(),
  strengths: z.array(z.string()),
  improvementRecommendations: z.array(z.string()),
  taskFeedback: z.record(z.string(), z.string()),
  competencyFeedback: z.record(z.string(), z.string()),
  authorId: z.string().optional(),
  authorName: z.string().optional(),
  updatedAt: z.string().optional(),
});

/**
 * Zod schema validating persisted TeacherAssessmentReviewRecord entries.
 */
export const TeacherAssessmentReviewRecordSchema = z.object({
  assessmentId: z.string().min(1),
  sessionId: z.string().min(1),
  studentId: z.string().min(1),
  classGroupId: z.string().min(1),
  track: SimulationTrackSchema,
  scenarioTitle: z.string().min(1),
  originalTotalScore: z.number().min(0),
  maxScore: z.number().positive(),
  originalCompetencyScores: z.record(z.string(), BaselineCompetencyScoreSchema),
  evaluatedAt: z.string().min(1),
  reviewStatus: AssessmentReviewStatusSchema,
  evidenceInspected: z.boolean(),
  reviewedByTeacherId: z.string().optional(),
  reviewedByTeacherName: z.string().optional(),
  reviewedAt: z.string().optional(),
  adjustments: z.array(ScoreAdjustmentRecordSchema),
  feedback: StructuredAssessmentFeedbackSchema,
  scoreReleased: z.boolean(),
  releasedAt: z.string().optional(),
  releasedByTeacherId: z.string().optional(),
});

/**
 * Zod schema validating append-only AssessmentAuditEntry records.
 */
export const AssessmentAuditEntrySchema = z.object({
  id: z.string().min(1),
  assessmentId: z.string().min(1),
  sessionId: z.string().min(1),
  studentId: z.string().min(1),
  whoId: z.string().min(1),
  whoName: z.string().min(1),
  whoRole: UserRoleSchema,
  action: z.enum([
    'REVIEW_STARTED',
    'EVIDENCE_INSPECTED',
    'FEEDBACK_SAVED',
    'MARKED_REVIEWED',
    'SCORE_ADJUSTED',
    'ASSESSMENT_RELEASED',
    'ACCESS_DENIED',
  ]),
  whatChanged: z.string().min(1),
  previousValue: z.string(),
  newValue: z.string(),
  reason: z.string().min(1),
  timestamp: z.string().min(1),
});
