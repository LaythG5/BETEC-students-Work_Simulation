import { useEffect, useMemo } from 'react';
import { Award, CheckCircle2, ClipboardList, Lock } from 'lucide-react';
import { Alert, Badge, DataTable, EmptyState, Progress } from '@/src/components/ui';
import { assessmentReviewService } from '@/src/modules/assessment';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { ClockService, EngineTaskStatus, useSimulationStore } from '../../core';
import { computeBusinessAssessment } from '../businessRules';
import { useBusinessWorkspaceStore } from '../businessWorkspaceStore';

/**
 * Business Performance application showing shift progress, completed tasks,
 * evidence generated, and confidential-by-default competency assessment status.
 */
export function BusinessPerformanceApp(_props: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const workspace = useBusinessWorkspaceStore((state) => state.workspace);
  const initForSession = useBusinessWorkspaceStore(
    (state) => state.initForSession,
  );

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  const assessment = useMemo(() => {
    if (!activeState || !workspace) return null;
    return computeBusinessAssessment(workspace, activeState);
  }, [activeState, workspace]);

  const releasedDetail = useMemo(() => {
    if (!user || !activeState || !activeState.scoreReleased) return null;
    try {
      return assessmentReviewService.getStudentTransparencyView(
        user,
        activeState.studentId,
        activeState.sessionId,
      );
    } catch {
      return null;
    }
  }, [user, activeState]);

  if (!activeState || !workspace) {
    return (
      <div className="p-6">
        <EmptyState
          title="Performance view unavailable"
          description="Launch a Business WORKSIM shift to inspect progress and evidence."
        />
      </div>
    );
  }

  const completedTasks = activeState.tasks.filter(
    (t) => t.status === EngineTaskStatus.Completed,
  );
  const isReleased = activeState.scoreReleased;

  return (
    <div className="p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Business Operations Shift Performance & Evidence</span>
          </h3>
          <p className="text-xs text-slate-500">
            Progress, deliverables, and generated evidence for {activeState.companyName}.
          </p>
        </div>
        <Badge tone={isReleased ? 'success' : 'warning'}>
          {isReleased ? 'Assessment Released' : 'Score Pending Instructor Release'}
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
          <p className="text-xs text-slate-500">Completed Tasks</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
            {completedTasks.length} / {activeState.tasks.length}
          </p>
        </div>
        <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
          <p className="text-xs text-slate-500">Evidence Artifacts</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
            {activeState.evidence.length}
          </p>
        </div>
        <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
          <p className="text-xs text-slate-500">Spreadsheet Edits</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
            {workspace.spreadsheetEditCount}
          </p>
        </div>
      </div>

      <Progress
        label={`Overall Shift Completion (${completedTasks.length}/${activeState.tasks.length} tasks)`}
        value={completedTasks.length}
        max={activeState.tasks.length}
        tone={completedTasks.length === activeState.tasks.length ? 'success' : 'primary'}
      />

      {isReleased && releasedDetail ? (
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-900">
              Released Competency Breakdown
            </h4>
            <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
              {releasedDetail.wasAdjusted && (
                <span className="text-slate-500">
                  Original {releasedDetail.originalTotalScore}/{releasedDetail.maxScore}
                </span>
              )}
              <span className="text-sm font-bold text-emerald-700">
                {releasedDetail.finalTotalScore} / {releasedDetail.maxScore}
              </span>
            </div>
          </div>

          {releasedDetail.wasAdjusted && releasedDetail.adjustments.length > 0 && (
            <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs space-y-1">
              <p className="font-semibold text-blue-900">
                Instructor Score Adjustments Applied
              </p>
              {releasedDetail.adjustments.map((adj) => (
                <p key={adj.id} className="text-blue-800">
                  {adj.competencyName}: {adj.originalCompetencyScore} →{' '}
                  {adj.revisedCompetencyScore} ({adj.reason} —{' '}
                  {adj.supportingExplanation})
                </p>
              ))}
            </div>
          )}

          {releasedDetail.feedback.generalFeedback && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-800">
              <span className="font-semibold">Instructor Feedback:</span>{' '}
              {releasedDetail.feedback.generalFeedback}
            </div>
          )}

          <div className="space-y-2.5">
            {releasedDetail.competencies.map((comp) => (
              <Progress
                key={comp.competencyId}
                label={`${comp.name} (${comp.weightPercent}%) — ${comp.effectiveScore}/${comp.maxPoints}${comp.wasAdjusted ? ` (Orig ${comp.originalScore})` : ''}`}
                value={comp.effectiveScore}
                max={comp.maxPoints}
              />
            ))}
          </div>
        </div>
      ) : isReleased && assessment ? (
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900">
              Released Competency Breakdown
            </h4>
            <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
              {assessment.totalScore} / {assessment.maxScore}
            </span>
          </div>
          <div className="space-y-2.5">
            {Object.values(assessment.competencies).map((comp) => (
              <Progress
                key={comp.name}
                label={`${comp.name} (${comp.weightPercent}%) — ${comp.score}/${comp.maxPoints}`}
                value={comp.score}
                max={comp.maxPoints}
              />
            ))}
          </div>
        </div>
      ) : (
        <Alert tone="info" title="Assessment Pending Instructor Release">
          <div className="flex items-start gap-2 text-xs">
            <Lock className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Your competency scores across Financial Literacy (25%), Spreadsheet Proficiency (20%), Investment Analysis (20%), Business Communication (15%), Decision-Making (10%), and Time Management (10%) are computed deterministically from your actions and remain confidential until released by your instructor.
            </span>
          </div>
        </Alert>
      )}

      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
          <ClipboardList className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span>Generated Evidence ({activeState.evidence.length})</span>
        </h4>
        <DataTable
          rows={[...activeState.evidence].reverse()}
          getRowKey={(row) => row.id}
          emptyTitle="No evidence recorded yet"
          emptyDescription="Work through Files, Spreadsheet, Finance, and Mail to generate evidence."
          columns={[
            {
              key: 'type',
              header: 'Artifact',
              render: (row) => <Badge tone="neutral">{row.artifactType}</Badge>,
            },
            {
              key: 'summary',
              header: 'Recorded Evidence',
              render: (row) => (
                <span className="text-xs text-slate-800">{row.summary}</span>
              ),
            },
            {
              key: 'time',
              header: 'Time',
              align: 'right',
              render: (row) => (
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {ClockService.formatClockDisplay(row.simulatedTimestamp)}
                </span>
              ),
            },
          ]}
        />
      </div>

      {completedTasks.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-slate-900">
            Completed Tasks
          </h4>
          <ul className="space-y-1.5">
            {completedTasks.map((t) => (
              <li
                key={t.id}
                className="text-xs text-slate-800 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span className="font-medium">{t.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
