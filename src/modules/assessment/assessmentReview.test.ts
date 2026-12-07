import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
import {
  AssessmentReviewService,
  AssessmentReviewStatus,
} from '@/src/modules/assessment';
import { AuthService } from '@/src/modules/auth/authService';
import { EvidenceService } from '@/src/modules/evidence';
import { createInitialBusinessWorkspaceState } from '@/src/modules/simulations/business/businessRules';
import {
  SimulationRepository,
  SimulationService,
} from '@/src/modules/simulations/core';
import { createInitialItWorkspaceState } from '@/src/modules/simulations/it/itRules';
import { getStudentPortalOverview } from '@/src/modules/students/studentService';
import { MemoryStorageAdapter } from '@/src/services/storage/StorageAdapter';
import { SimulationTrack } from '@/src/types';
import { AuthorizationError, DomainValidationError } from '@/src/utils/errors';

function createReviewTestContext() {
  const storage = new MemoryStorageAdapter();
  const auth = new AuthService(storage);
  const simRepo = new SimulationRepository(storage);
  const simService = new SimulationService(simRepo, undefined, auth);
  const evidence = new EvidenceService(auth, simRepo, storage);
  const assessment = new AssessmentReviewService(auth, simRepo, evidence, storage);

  return { storage, auth, simRepo, simService, evidence, assessment };
}

describe('WORKSIM Teacher-in-the-Loop Assessment Review, Evidence Inspection & Audit System', () => {
  it('enforces evidence inspection gate, mandatory adjustment reasons, original score preservation, audit history, and student release transparency', () => {
    const ctx = createReviewTestContext();
    const { user: elena } = ctx.auth.loginAsDemoUser('usr-teacher-1');
    const { user: maya } = ctx.auth.loginAsDemoUser('usr-student-1');
    if (!elena || !maya) throw new Error('Expected demo users');
    if (!elena || !maya) throw new Error('Expected demo users');

    // 1. Before release, Maya MUST NOT see sim-maya-it-prev assessment (score 79)
    expect(
      ctx.assessment.getStudentTransparencyView(maya, maya.id, 'sim-maya-it-prev'),
    ).toBeNull();

    const preReleasePortal = getStudentPortalOverview(
      maya,
      maya.id,
      ctx.auth,
      ctx.simRepo,
      ctx.assessment,
    );
    const preRow = preReleasePortal.historyRows.find(
      (r) => r.sessionId === 'sim-maya-it-prev',
    );
    expect(preRow?.assessmentStatus).toBe('Pending Release');
    expect(preRow?.releasedScore).toBeNull();

    // 2. Teacher opens review: NOT_REVIEWED -> UNDER_REVIEW
    const started = ctx.assessment.beginReview(elena, 'sim-maya-it-prev');
    expect(started.reviewStatus).toBe(AssessmentReviewStatus.UNDER_REVIEW);
    expect(started.originalTotalScore).toBe(79);
    expect(started.evidenceInspected).toBe(false);

    // 3. Attempting to adjust score or mark reviewed BEFORE inspecting evidence must fail
    expect(() =>
      ctx.assessment.adjustCompetencyScore(elena, {
        sessionId: 'sim-maya-it-prev',
        competencyId: 'comp-it-triage',
        revisedScore: 44,
        reason: 'Partial credit for routing rationale',
        supportingExplanation:
          'Student escalated within policy window and documented symptom summary.',
      }),
    ).toThrow(DomainValidationError);

    expect(() =>
      ctx.assessment.markAsReviewed(elena, 'sim-maya-it-prev'),
    ).toThrow(DomainValidationError);

    // 4. Inspect evidence (read-only) -> unlocks review sign-off and adjustments
    const inspected = ctx.assessment.markEvidenceInspected(
      elena,
      'sim-maya-it-prev',
      'Help Desk & Escalation Notes',
    );
    expect(inspected.evidenceInspected).toBe(true);

    // 5. Reject missing/short adjustment reasons and explanations
    expect(() =>
      ctx.assessment.adjustCompetencyScore(elena, {
        sessionId: 'sim-maya-it-prev',
        competencyId: 'comp-it-triage',
        revisedScore: 44,
        reason: 'Too short',
        supportingExplanation: 'Valid explanation with enough details.',
      }),
    ).toThrow(DomainValidationError);

    expect(() =>
      ctx.assessment.adjustCompetencyScore(elena, {
        sessionId: 'sim-maya-it-prev',
        competencyId: 'comp-it-triage',
        revisedScore: 44,
        reason: 'Valid adjustment reason provided',
        supportingExplanation: 'Too brief',
      }),
    ).toThrow(DomainValidationError);

    // 6. Valid documented score adjustment: comp-it-triage 40 -> 45 (total 79 -> 84)
    const adjusted = ctx.assessment.adjustCompetencyScore(elena, {
      sessionId: 'sim-maya-it-prev',
      competencyId: 'comp-it-triage',
      revisedScore: 45,
      reason: 'Awarded credit for clean Tier 2 escalation criteria',
      supportingExplanation:
        'Ticket notes identified hardware symptom and routed accurately to Facilities/Network.',
    });
    expect(adjusted.reviewStatus).toBe(AssessmentReviewStatus.ADJUSTED);
    // Original score MUST remain permanently preserved at 79!
    expect(adjusted.originalTotalScore).toBe(79);
    expect(adjusted.effectiveTotalScore).toBe(84);
    expect(adjusted.wasAdjusted).toBe(true);

    // 7. Save structured feedback
    const withFeedback = ctx.assessment.saveFeedback(elena, {
      sessionId: 'sim-maya-it-prev',
      generalFeedback:
        'Strong escalation discipline; tighten initial response phrasing.',
      strengths: ['Followed policy routing accurately'],
      improvementRecommendations: ['Confirm user availability windows upfront'],
      taskFeedback: { 'task-1': 'Clear triage notes.' },
      competencyFeedback: {
        'comp-it-triage': 'Solid hardware isolation checklist.',
      },
    });
    expect(withFeedback.feedback.generalFeedback).toContain(
      'Strong escalation discipline',
    );

    // 8. Release to student
    const released = ctx.assessment.releaseAssessmentToStudent(
      elena,
      'sim-maya-it-prev',
    );
    expect(released.scoreReleased).toBe(true);

    // 9. Verify append-only Audit Log captured every step accurately
    const auditLog = ctx.assessment.getAuditLogForSession(
      elena,
      'sim-maya-it-prev',
    );
    const actions = auditLog.map((e) => e.action);
    expect(actions).toContain('REVIEW_STARTED');
    expect(actions).toContain('EVIDENCE_INSPECTED');
    expect(actions).toContain('SCORE_ADJUSTED');
    expect(actions).toContain('FEEDBACK_SAVED');
    expect(actions).toContain('ASSESSMENT_RELEASED');

    const adjAudit = auditLog.find((e) => e.action === 'SCORE_ADJUSTED');
    expect(adjAudit?.whoId).toBe(elena.id);
    expect(adjAudit?.previousValue).toContain('40/50');
    expect(adjAudit?.newValue).toContain('45/50');
    expect(adjAudit?.reason).toContain('Awarded credit');

    // 10. Verify student transparency AFTER release
    const studentDetail = ctx.assessment.getStudentTransparencyView(
      maya,
      maya.id,
      'sim-maya-it-prev',
    );
    expect(studentDetail).not.toBeNull();
    expect(studentDetail?.originalTotalScore).toBe(79);
    expect(studentDetail?.finalTotalScore).toBe(84);
    expect(studentDetail?.wasAdjusted).toBe(true);
    expect(studentDetail?.adjustments[0]?.reason).toBe(
      'Awarded credit for clean Tier 2 escalation criteria',
    );
    expect(studentDetail?.feedback.generalFeedback).toContain(
      'Strong escalation discipline',
    );

    const postReleasePortal = getStudentPortalOverview(
      maya,
      maya.id,
      ctx.auth,
      ctx.simRepo,
      ctx.assessment,
    );
    const postRow = postReleasePortal.historyRows.find(
      (r) => r.sessionId === 'sim-maya-it-prev',
    );
    expect(postRow?.assessmentStatus).toBe('Released');
    expect(postRow?.releasedScore).toBe(84);
    expect(postRow?.originalScore).toBe(79);
    expect(postRow?.wasAdjusted).toBe(true);
  });

  it('prevents unauthorized score adjustments, feedback edits, or releases by students, unassigned teachers, and admins, logging ACCESS_DENIED', () => {
    const ctx = createReviewTestContext();
    const { user: elena } = ctx.auth.loginAsDemoUser('usr-teacher-1');
    const { user: david } = ctx.auth.loginAsDemoUser('usr-teacher-2');
    const { user: maya } = ctx.auth.loginAsDemoUser('usr-student-1');
    const { user: admin } = ctx.auth.loginAsDemoUser('usr-admin-1');
    if (!elena || !david || !maya || !admin) {
      throw new Error('Expected demo users');
    }

    // Ensure record exists & evidence inspected by Elena
    ctx.assessment.beginReview(elena, 'sim-maya-it-prev');
    ctx.assessment.markEvidenceInspected(elena, 'sim-maya-it-prev', 'Audit');

    // Student cannot modify feedback or scores or release
    expect(() =>
      ctx.assessment.saveFeedback(maya, {
        sessionId: 'sim-maya-it-prev',
        generalFeedback: 'Self-approved 100',
        strengths: [],
        improvementRecommendations: [],
      }),
    ).toThrow(AuthorizationError);

    expect(() =>
      ctx.assessment.adjustCompetencyScore(maya, {
        sessionId: 'sim-maya-it-prev',
        competencyId: 'comp-it-triage',
        revisedScore: 50,
        reason: 'Student attempting self adjustment',
        supportingExplanation: 'Unauthorized student adjustment attempt.',
      }),
    ).toThrow(AuthorizationError);

    expect(() =>
      ctx.assessment.releaseAssessmentToStudent(maya, 'sim-maya-it-prev'),
    ).toThrow(AuthorizationError);

    // Unassigned Teacher (David) cannot modify Elena's student
    expect(() =>
      ctx.assessment.adjustCompetencyScore(david, {
        sessionId: 'sim-maya-it-prev',
        competencyId: 'comp-it-triage',
        revisedScore: 50,
        reason: 'Unassigned teacher attempt',
        supportingExplanation: 'Teacher from another cohort attempting edit.',
      }),
    ).toThrow(AuthorizationError);

    // Admin actions must remain separate from instructor grading/adjustments
    expect(() =>
      ctx.assessment.adjustCompetencyScore(admin, {
        sessionId: 'sim-maya-it-prev',
        competencyId: 'comp-it-triage',
        revisedScore: 50,
        reason: 'Admin override attempt',
        supportingExplanation: 'Admins cannot alter instructor assessments.',
      }),
    ).toThrow(AuthorizationError);

    const audit = ctx.assessment.getAuditLogForSession(elena, 'sim-maya-it-prev');
    const deniedCount = audit.filter((e) => e.action === 'ACCESS_DENIED').length;
    expect(deniedCount).toBeGreaterThanOrEqual(4);
  });

  it('extracts read-only IT tickets and Business spreadsheet raw formulas + evaluated values accurately', () => {
    const ctx = createReviewTestContext();
    const { user: elena } = ctx.auth.loginAsDemoUser('usr-teacher-1');
    const { user: maya } = ctx.auth.loginAsDemoUser('usr-student-1');
    if (!maya) throw new Error('Expected Maya user');

    // Seed an engine Business session with real formulas in spreadsheet cells
    const busSession = ctx.simService.startSimulation(maya, {
      studentId: maya.id,
      track: SimulationTrack.Business,
    });
    const busWorkspace = createInitialBusinessWorkspaceState(busSession.sessionId);
    const modifiedBus = {
      ...busWorkspace,
      spreadsheetEditCount: 3,
      sheets: busWorkspace.sheets.map((sheet, idx) =>
        idx === 0
          ? {
              ...sheet,
              cells: {
                ...sheet.cells,
                B6: {
                  raw: '=SUM(B2:B5)',
                  format: 'currency' as const,
                },
              },
            }
          : sheet,
      ),
    };
    ctx.storage.setItem(
      STORAGE_KEYS.BUSINESS_WORKSPACE_STATES,
      JSON.stringify({ [busSession.sessionId]: modifiedBus }),
    );

    const busBundle = ctx.evidence.getSessionEvidenceBundle(
      elena,
      busSession.sessionId,
    );
    expect(busBundle.source).toBe('engine');
    const firstSheet = busBundle.businessEvidence?.sheets[0];
    expect(firstSheet?.cells.B6?.raw).toBe('=SUM(B2:B5)');
    expect(firstSheet?.cells.B6?.isFormula).toBe(true);
    expect(typeof firstSheet?.cells.B6?.evaluatedValue).toBe('number');
    expect(Number(firstSheet?.cells.B6?.evaluatedValue)).toBeGreaterThan(0);

    // Seed an engine IT session with real ticket resolution notes
    const itSession = ctx.simService.startSimulation(maya, {
      studentId: maya.id,
      track: SimulationTrack.IT,
    });
    const itWorkspace = createInitialItWorkspaceState(itSession.sessionId);
    const modifiedIt = {
      ...itWorkspace,
      tickets: itWorkspace.tickets.map((t, idx) =>
        idx === 0
          ? {
              ...t,
              status: 'Resolved' as const,
              resolutionNotes: 'Replaced loose DisplayPort cable and verified POST.',
            }
          : t,
      ),
    };
    ctx.storage.setItem(
      STORAGE_KEYS.IT_WORKSPACE_STATES,
      JSON.stringify({ [itSession.sessionId]: modifiedIt }),
    );

    const itBundle = ctx.evidence.getSessionEvidenceBundle(
      elena,
      itSession.sessionId,
    );
    expect(itBundle.source).toBe('engine');
    expect(itBundle.itEvidence?.tickets[0]?.resolutionNotes).toContain(
      'DisplayPort cable',
    );
  });
});
