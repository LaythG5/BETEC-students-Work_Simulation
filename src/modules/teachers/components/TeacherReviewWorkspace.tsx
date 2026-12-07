import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  History,
  Lock,
  MessageSquarePlus,
  PlayCircle,
  Scale,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  DataTable,
  EmptyState,
  Input,
  Progress,
  SurfaceCard,
  Textarea,
  useToastStore,
} from '@/src/components/ui';
import {
  AssessmentAuditEntry,
  AssessmentReviewStatus,
  EffectiveCompetencyBreakdownItem,
  assessmentReviewService,
} from '@/src/modules/assessment';
import { ClockService } from '@/src/modules/simulations/core';
import {
  TeacherStudentDetailOverview,
  TeacherStudentSessionDetail,
} from '@/src/modules/teachers/teacherService';
import { User } from '@/src/types';
import {
  formatShortDate,
  formatSimulationStatus,
  formatTrackLabel,
} from '@/src/utils/format';
import { EvidenceInspectorPanel } from './EvidenceInspectorPanel';
import { ScoreAdjustmentModal } from './ScoreAdjustmentModal';

export interface TeacherReviewWorkspaceProps {
  readonly actor: User;
  readonly detail: TeacherStudentDetailOverview;
  readonly initialSessionId?: string | null;
  readonly onBackToList?: () => void;
  readonly onMutated: () => void;
}

export function reviewStatusTone(status: AssessmentReviewStatus) {
  switch (status) {
    case AssessmentReviewStatus.NOT_REVIEWED:
      return 'neutral';
    case AssessmentReviewStatus.UNDER_REVIEW:
      return 'warning';
    case AssessmentReviewStatus.REVIEWED:
      return 'success';
    case AssessmentReviewStatus.ADJUSTED:
      return 'info';
  }
}

export function formatReviewStatusLabel(status: AssessmentReviewStatus): string {
  switch (status) {
    case AssessmentReviewStatus.NOT_REVIEWED:
      return 'Not Reviewed';
    case AssessmentReviewStatus.UNDER_REVIEW:
      return 'Under Review';
    case AssessmentReviewStatus.REVIEWED:
      return 'Reviewed';
    case AssessmentReviewStatus.ADJUSTED:
      return 'Adjusted';
  }
}

/**
 * Full Individual Student Review & Teacher-in-the-Loop workbench combining
 * simulation history, read-only evidence inspection, structured feedback,
 * documented score adjustments, release controls, and append-only audit logs.
 */
export function TeacherReviewWorkspace({
  actor,
  detail,
  initialSessionId,
  onBackToList,
  onMutated,
}: TeacherReviewWorkspaceProps) {
  const pushToast = useToastStore((state) => state.pushToast);

  const [selectedSessionId, setSelectedSessionId] = useState<string>(() => {
    if (
      initialSessionId &&
      detail.sessions.some((s) => s.session.id === initialSessionId)
    ) {
      return initialSessionId;
    }
    return detail.sessions[0]?.session.id ?? '';
  });

  useEffect(() => {
    if (
      initialSessionId &&
      detail.sessions.some((s) => s.session.id === initialSessionId)
    ) {
      setSelectedSessionId(initialSessionId);
    } else if (
      detail.sessions.length > 0 &&
      !detail.sessions.some((s) => s.session.id === selectedSessionId)
    ) {
      const fallback = detail.sessions[0];
      if (fallback) {
        setSelectedSessionId(fallback.session.id);
      }
    }
  }, [detail.student.id, initialSessionId, detail.sessions, selectedSessionId]);

  const activeSessionDetail: TeacherStudentSessionDetail | undefined =
    detail.sessions.find((s) => s.session.id === selectedSessionId) ??
    detail.sessions[0];

  const [adjustingComp, setAdjustingComp] =
    useState<EffectiveCompetencyBreakdownItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Structured feedback local form state
  const [generalFeedback, setGeneralFeedback] = useState('');
  const [strengthsText, setStrengthsText] = useState('');
  const [improvementsText, setImprovementsText] = useState('');
  const [compFeedbackMap, setCompFeedbackMap] = useState<
    Record<string, string>
  >({});
  const [taskFeedbackMap, setTaskFeedbackMap] = useState<
    Record<string, string>
  >({});
  const [selectedTaskForNote, setSelectedTaskForNote] = useState('');
  const [taskNoteDraft, setTaskNoteDraft] = useState('');

  useEffect(() => {
    setActionError(null);
    const fb = activeSessionDetail?.assessment?.feedback;
    if (fb) {
      setGeneralFeedback(fb.generalFeedback);
      setStrengthsText(fb.strengths.join('\n'));
      setImprovementsText(fb.improvementRecommendations.join('\n'));
      setCompFeedbackMap({ ...fb.competencyFeedback });
      setTaskFeedbackMap({ ...fb.taskFeedback });
    } else {
      setGeneralFeedback('');
      setStrengthsText('');
      setImprovementsText('');
      setCompFeedbackMap({});
      setTaskFeedbackMap({});
    }
    const allTasks = [
      ...(activeSessionDetail?.evidenceBundle.completedTasks ?? []),
      ...(activeSessionDetail?.evidenceBundle.pendingTasks ?? []),
    ];
    setSelectedTaskForNote(allTasks[0]?.id ?? '');
    setTaskNoteDraft(
      allTasks[0]?.id
        ? activeSessionDetail?.assessment?.feedback.taskFeedback[
            allTasks[0].id
          ] ?? ''
        : '',
    );
  }, [activeSessionDetail?.session.id, activeSessionDetail?.assessment?.reviewedAt, activeSessionDetail?.assessment?.feedback.updatedAt]);

  if (!activeSessionDetail) {
    return (
      <SurfaceCard title={`Student Review · ${detail.student.displayName}`}>
        <EmptyState
          title="No simulation sessions yet"
          description={`${detail.student.displayName} has not launched an IT WORKSIM or Business WORKSIM simulation yet.`}
        />
      </SurfaceCard>
    );
  }

  const { session, assessment, evidenceBundle, auditEntries } =
    activeSessionDetail;
  const allTasks = [
    ...evidenceBundle.completedTasks,
    ...evidenceBundle.pendingTasks,
  ];
  const isFinalizable = assessment !== null && !assessment.isProvisional;

  function runGuardedAction(fn: () => void, successTitle: string, successDesc: string) {
    setActionError(null);
    try {
      fn();
      pushToast({
        title: successTitle,
        description: successDesc,
        tone: 'success',
      });
      onMutated();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to complete action.',
      );
    }
  }

  function handleInspectEvidence(sectionLabel: string) {
    if (!assessment || assessment.isProvisional) return;
    try {
      assessmentReviewService.markEvidenceInspected(
        actor,
        session.id,
        sectionLabel,
      );
      onMutated();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to log evidence inspection.',
      );
    }
  }

  function handleBeginReview() {
    runGuardedAction(
      () => assessmentReviewService.beginReview(actor, session.id),
      'Review Started',
      `Marked ${detail.student.displayName}'s submission as Under Review.`,
    );
  }

  function handleMarkReviewed() {
    runGuardedAction(
      () => assessmentReviewService.markAsReviewed(actor, session.id),
      'Review Completed',
      'Assessment marked as reviewed after evidence verification.',
    );
  }

  function handleReleaseToStudent() {
    runGuardedAction(
      () => assessmentReviewService.releaseAssessmentToStudent(actor, session.id),
      'Assessment Released',
      `${detail.student.displayName} can now view scores, explanations, and feedback.`,
    );
  }

  function handleSaveFeedback() {
    const mergedTaskNotes = { ...taskFeedbackMap };
    if (selectedTaskForNote && taskNoteDraft.trim()) {
      mergedTaskNotes[selectedTaskForNote] = taskNoteDraft.trim();
    }

    const strengths = strengthsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const improvements = improvementsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    runGuardedAction(
      () =>
        assessmentReviewService.saveFeedback(actor, {
          sessionId: session.id,
          generalFeedback,
          strengths,
          improvementRecommendations: improvements,
          taskFeedback: mergedTaskNotes,
          competencyFeedback: compFeedbackMap,
        }),
      'Structured Feedback Saved',
      'Instructor coaching feedback has been saved and logged.',
    );
  }

  function handleSubmitAdjustment(payload: {
    readonly competencyId: string;
    readonly revisedScore: number;
    readonly reason: string;
    readonly supportingExplanation: string;
  }) {
    runGuardedAction(
      () => {
        assessmentReviewService.adjustCompetencyScore(actor, {
          sessionId: session.id,
          competencyId: payload.competencyId,
          revisedScore: payload.revisedScore,
          reason: payload.reason,
          supportingExplanation: payload.supportingExplanation,
        });
        setAdjustingComp(null);
      },
      'Score Adjustment Recorded',
      'Original automated score preserved; adjustment added to audit log.',
    );
  }

  return (
    <div className="space-y-6">
      {/* Student Header & Simulation History Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>
                {detail.classGroup.code} · {detail.classGroup.name}
              </span>
              <span>·</span>
              <span className="font-mono tabular-nums">
                {detail.profile.studentCode}
              </span>
              <span>·</span>
              <span className="font-mono">{detail.student.email}</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {detail.student.displayName}
            </h2>
          </div>

          {onBackToList && (
            <Button variant="outline" size="sm" onClick={onBackToList}>
              Back to Cohort Overview
            </Button>
          )}
        </div>

        {/* Session Selector */}
        <div className="border-t border-slate-200 pt-3">
          <p className="text-xs font-medium text-slate-500 mb-2">
            Simulation History ({detail.sessions.length} session
            {detail.sessions.length === 1 ? '' : 's'})
          </p>
          <div className="flex flex-wrap gap-2">
            {detail.sessions.map((item) => {
              const selected = item.session.id === session.id;
              return (
                <button
                  key={item.session.id}
                  type="button"
                  onClick={() => setSelectedSessionId(item.session.id)}
                  className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                    selected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="font-semibold">
                    {formatTrackLabel(item.session.track)} ·{' '}
                    {formatSimulationStatus(item.session.status)}
                  </div>
                  <div
                    className={`mt-0.5 truncate max-w-[240px] ${
                      selected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {item.session.scenarioTitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {actionError && (
        <Alert tone="error" title="Review Action Blocked">
          {actionError}
        </Alert>
      )}

      {/* Assessment Overview & Review State Controls */}
      <SurfaceCard
        title={`${formatTrackLabel(session.track)} — ${session.scenarioTitle}`}
        description={`${session.companyName} · ${session.roleTitle} · Session Status: ${formatSimulationStatus(session.status)}`}
        actions={
          assessment && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={reviewStatusTone(assessment.reviewStatus)}>
                {formatReviewStatusLabel(assessment.reviewStatus)}
              </Badge>
              <Badge tone={assessment.scoreReleased ? 'success' : 'warning'}>
                {assessment.scoreReleased
                  ? 'Released to Student'
                  : 'Confidential (Unreleased)'}
              </Badge>
            </div>
          )
        }
      >
        {!assessment ? (
          <EmptyState
            title="No assessment computed yet"
            description="Complete or submit a simulation session to generate a deterministic competency baseline."
          />
        ) : (
          <div className="space-y-5">
            {/* Score Banner: Original Preserved vs Effective + Workflow Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    Original Automated Score
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                    {assessment.originalTotalScore}/{assessment.maxScore}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    {assessment.wasAdjusted
                      ? 'Adjusted Score'
                      : assessment.isProvisional
                        ? 'Provisional Score'
                        : 'Final Effective Score'}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-blue-700 tabular-nums">
                    {assessment.effectiveTotalScore}/{assessment.maxScore}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Evidence Gate</p>
                  <p className="mt-1 text-xs font-semibold text-slate-800 flex items-center gap-1">
                    {assessment.evidenceInspected ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                        <span>Inspected</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4 text-amber-700" aria-hidden="true" />
                        <span>Inspection Required</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-wrap lg:justify-end gap-2">
                {assessment.isProvisional ? (
                  <p className="text-xs text-slate-600">
                    Simulation still in progress — review & release unlock once submitted.
                  </p>
                ) : (
                  <>
                    {assessment.reviewStatus ===
                      AssessmentReviewStatus.NOT_REVIEWED && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleBeginReview}
                      >
                        <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Begin Review</span>
                      </Button>
                    )}

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!assessment.evidenceInspected}
                      onClick={handleMarkReviewed}
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mark as Reviewed</span>
                    </Button>

                    <Button
                      variant="primary"
                      size="sm"
                      disabled={
                        assessment.scoreReleased ||
                        (assessment.reviewStatus !==
                          AssessmentReviewStatus.REVIEWED &&
                          assessment.reviewStatus !==
                            AssessmentReviewStatus.ADJUSTED)
                      }
                      onClick={handleReleaseToStudent}
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {assessment.scoreReleased
                          ? 'Already Released'
                          : 'Release to Student'}
                      </span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Competency Breakdown + Adjust Controls */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Competency Breakdown
                </h3>
                {isFinalizable && !assessment.evidenceInspected && (
                  <p className="text-xs text-amber-800">
                    Inspect supporting evidence tabs below before adjusting any competency score.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {assessment.competencies.map((comp) => (
                  <div
                    key={comp.competencyId}
                    className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {comp.name}{' '}
                          <span className="font-normal text-slate-500">
                            ({comp.weightPercent}%)
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-700 tabular-nums">
                          Score: <strong>{comp.effectiveScore}</strong>/
                          {comp.maxPoints}
                          {comp.wasAdjusted && (
                            <span className="ml-2 text-blue-700">
                              (Orig {comp.originalScore})
                            </span>
                          )}
                        </p>
                      </div>

                      {isFinalizable && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!assessment.evidenceInspected}
                          onClick={() => setAdjustingComp(comp)}
                        >
                          <Scale className="h-3 w-3" aria-hidden="true" />
                          <span>Adjust</span>
                        </Button>
                      )}
                    </div>

                    <Progress
                      label={`${comp.name} attainment`}
                      value={comp.effectiveScore}
                      max={comp.maxPoints}
                      tone={comp.wasAdjusted ? 'primary' : 'success'}
                    />

                    <p className="text-xs text-slate-600">
                      {comp.evidenceSummary}
                    </p>

                    {comp.latestAdjustment && (
                      <div className="text-[11px] bg-blue-50 border border-blue-200 rounded p-2 text-blue-900">
                        <span className="font-semibold">Latest Adjustment:</span>{' '}
                        {comp.latestAdjustment.reason}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Strengths & Areas Requiring Improvement */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 text-xs">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5">
                <p className="font-bold text-emerald-950">
                  Observed Strengths
                </p>
                {assessment.derivedStrengths.length === 0 ? (
                  <p className="mt-1 text-emerald-800">
                    No competencies scored at or above the 80% threshold yet.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1 list-disc list-inside text-emerald-900">
                    {assessment.derivedStrengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
                <p className="font-bold text-amber-950">
                  Areas Requiring Improvement
                </p>
                {assessment.derivedAreasForImprovement.length === 0 ? (
                  <p className="mt-1 text-amber-900">
                    All evaluated competencies meet or exceed the 70% readiness threshold.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1 list-disc list-inside text-amber-900">
                    {assessment.derivedAreasForImprovement.map((area) => (
                      <li key={area}>{area}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </SurfaceCard>

      {/* Completed Tasks, Missed Deadlines & Important Decisions */}
      <SurfaceCard
        title="Tasks, Deadlines & Recorded Decisions"
        description="Real task completion states, missed shift deadlines, and key professional decisions captured by the engine."
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          {/* Completed Tasks */}
          <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <FileCheck2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Completed Tasks ({evidenceBundle.completedTasks.length})</span>
            </h4>
            {evidenceBundle.completedTasks.length === 0 ? (
              <p className="text-slate-500">No completed tasks recorded.</p>
            ) : (
              <ul className="space-y-1.5">
                {evidenceBundle.completedTasks.map((t) => (
                  <li
                    key={t.id}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2"
                  >
                    <p className="font-semibold text-slate-900">{t.title}</p>
                    <p className="mt-0.5 text-slate-500 font-mono tabular-nums">
                      Due {ClockService.formatClockDisplay(t.dueAt)}
                      {t.completedAt
                        ? ` · Done ${ClockService.formatClockDisplay(t.completedAt)}`
                        : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Missed Deadlines */}
          <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-rose-700" aria-hidden="true" />
              <span>Missed Deadlines ({evidenceBundle.missedDeadlines.length})</span>
            </h4>
            {evidenceBundle.missedDeadlines.length === 0 ? (
              <p className="text-slate-600">No missed deadlines recorded.</p>
            ) : (
              <ul className="space-y-1.5">
                {evidenceBundle.missedDeadlines.map((md) => (
                  <li
                    key={md.taskId}
                    className="bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-2 text-rose-950"
                  >
                    <p className="font-semibold flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{md.title}</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums">
                      Due {ClockService.formatClockDisplay(md.dueAt)}
                      {md.completedAt
                        ? ` · Submitted ${ClockService.formatClockDisplay(md.completedAt)}`
                        : ` · Status: ${md.status}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Important Decisions */}
          <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Important Decisions ({evidenceBundle.decisions.length})</span>
            </h4>
            {evidenceBundle.decisions.length === 0 ? (
              <p className="text-slate-500">
                No explicit decision records logged for this session.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {evidenceBundle.decisions.map((dec) => (
                  <li
                    key={`${dec.eventId}-${dec.actionId}-${dec.simulatedTimestamp}`}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2"
                  >
                    <p className="font-semibold text-slate-900">
                      {dec.eventId} · {dec.actionId}
                    </p>
                    <p className="mt-0.5 text-slate-700">
                      {dec.consequenceSummary}
                    </p>
                    {dec.rationale && (
                      <p className="mt-0.5 text-slate-600">{dec.rationale}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </SurfaceCard>

      {/* Read-Only Evidence Inspection Panel */}
      <SurfaceCard
        title="Supporting Evidence & Deliverables (Read-Only)"
        description="Inspect tickets, communications, spreadsheet formulas, analyses, reports, and chronological actions before adjusting or signing off."
      >
        <EvidenceInspectorPanel
          bundle={evidenceBundle}
          evidenceInspected={assessment?.evidenceInspected ?? false}
          onInspectEvidence={handleInspectEvidence}
        />
      </SurfaceCard>

      {/* Structured Instructor Feedback Editor */}
      {isFinalizable && assessment && (
        <SurfaceCard
          title="Structured Instructor Feedback"
          description="Provide coaching commentary, strengths, improvement recommendations, and task/competency-specific guidance."
        >
          <div className="space-y-4">
            <Textarea
              label="General Assessment Feedback"
              placeholder="Summarize overall workplace readiness, professionalism, and key observations..."
              rows={3}
              value={generalFeedback}
              onChange={(e) => setGeneralFeedback(e.target.value)}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Textarea
                label="Strengths (one per line)"
                placeholder="Clear diagnostic sequencing&#10;Accurate SUM/profit formulas"
                rows={3}
                value={strengthsText}
                onChange={(e) => setStrengthsText(e.target.value)}
              />
              <Textarea
                label="Improvement Recommendations (one per line)"
                placeholder="Include explicit root-cause notes in escalations&#10;Verify invoice totals before executive reply"
                rows={3}
                value={improvementsText}
                onChange={(e) => setImprovementsText(e.target.value)}
              />
            </div>

            {/* Competency-Specific Notes */}
            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Competency-Specific Feedback (Optional)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {assessment.competencies.map((comp) => (
                  <Input
                    key={comp.competencyId}
                    label={comp.name}
                    placeholder={`Coaching note for ${comp.name}...`}
                    value={compFeedbackMap[comp.competencyId] ?? ''}
                    onChange={(e) =>
                      setCompFeedbackMap((prev) => ({
                        ...prev,
                        [comp.competencyId]: e.target.value,
                      }))
                    }
                  />
                ))}
              </div>
            </div>

            {/* Task-Specific Feedback */}
            {allTasks.length > 0 && (
              <div className="border-t border-slate-200 pt-4 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Task-Specific Feedback (Optional)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-5 space-y-1.5">
                    <label
                      htmlFor="task-feedback-select"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Select Task
                    </label>
                    <select
                      id="task-feedback-select"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                      value={selectedTaskForNote}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        if (selectedTaskForNote && taskNoteDraft.trim()) {
                          setTaskFeedbackMap((prev) => ({
                            ...prev,
                            [selectedTaskForNote]: taskNoteDraft.trim(),
                          }));
                        }
                        setSelectedTaskForNote(nextId);
                        setTaskNoteDraft(taskFeedbackMap[nextId] ?? '');
                      }}
                    >
                      {allTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-7">
                    <Input
                      label="Task Coaching Note"
                      placeholder="Specific note for this task deliverable..."
                      value={taskNoteDraft}
                      onChange={(e) => setTaskNoteDraft(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="primary" onClick={handleSaveFeedback}>
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                <span>Save Structured Feedback</span>
              </Button>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* Append-Only Audit History */}
      <SurfaceCard
        title="Assessment Review Audit Trail (Append-Only)"
        description="Immutable log of all evidence inspections, feedback updates, score adjustments, and student releases."
      >
        {auditEntries.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" aria-hidden="true" />}
            title="No review audit entries yet"
            description="Actions taken in this review workbench are permanently appended here."
          />
        ) : (
          <DataTable<AssessmentAuditEntry>
            rows={auditEntries}
            getRowKey={(entry) => entry.id}
            columns={[
              {
                key: 'time',
                header: 'Timestamp',
                render: (entry) => (
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {formatShortDate(entry.timestamp)}
                  </span>
                ),
              },
              {
                key: 'who',
                header: 'Actor',
                render: (entry) => (
                  <div className="text-xs">
                    <span className="font-semibold text-slate-900">
                      {entry.whoName}
                    </span>{' '}
                    <span className="text-slate-500">({entry.whoRole})</span>
                  </div>
                ),
              },
              {
                key: 'action',
                header: 'Action',
                render: (entry) => (
                  <Badge
                    tone={
                      entry.action === 'SCORE_ADJUSTED'
                        ? 'info'
                        : entry.action === 'ASSESSMENT_RELEASED'
                          ? 'success'
                          : entry.action === 'ACCESS_DENIED'
                            ? 'danger'
                            : 'neutral'
                    }
                  >
                    {entry.action}
                  </Badge>
                ),
              },
              {
                key: 'change',
                header: 'Change',
                render: (entry) => (
                  <div className="text-xs">
                    <p className="font-medium text-slate-900">
                      {entry.whatChanged}
                    </p>
                    <p className="font-mono text-slate-600">
                      {entry.previousValue} → {entry.newValue}
                    </p>
                  </div>
                ),
              },
              {
                key: 'reason',
                header: 'Reason / Details',
                render: (entry) => (
                  <span className="text-xs text-slate-700">{entry.reason}</span>
                ),
              },
            ]}
          />
        )}
      </SurfaceCard>

      {/* Score Adjustment Modal */}
      {assessment && (
        <ScoreAdjustmentModal
          isOpen={adjustingComp !== null}
          competency={adjustingComp}
          originalTotalScore={assessment.originalTotalScore}
          effectiveTotalScore={assessment.effectiveTotalScore}
          maxScore={assessment.maxScore}
          onClose={() => setAdjustingComp(null)}
          onSubmit={handleSubmitAdjustment}
        />
      )}
    </div>
  );
}
