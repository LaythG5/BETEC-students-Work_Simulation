import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Cpu,
  FileSearch,
  FolderCheck,
  GraduationCap,
  Lock,
  Play,
  UserCheck,
} from 'lucide-react';
import { TRACK_CATALOG } from '@/src/app/config/appConfig';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  DataTable,
  EmptyState,
  Modal,
  Progress,
  SurfaceCard,
  useToastStore,
} from '@/src/components/ui';
import { StudentReleasedAssessmentDetail } from '@/src/modules/assessment';
import {
  ClockService,
  EngineTaskStatus,
  scenarioService,
  useSimulationStore,
} from '@/src/modules/simulations/core';
import {
  getStudentPortalOverview,
  StudentSimulationHistoryRow,
} from '@/src/modules/students/studentService';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus, SimulationTrack } from '@/src/types';
import {
  formatShortDate,
  formatSimulationStatus,
  formatTrackLabel,
} from '@/src/utils/format';

function statusTone(status: SimulationStatus) {
  switch (status) {
    case SimulationStatus.Assessed:
    case SimulationStatus.Completed:
    case SimulationStatus.Submitted:
      return 'success';
    case SimulationStatus.InProgress:
      return 'info';
    case SimulationStatus.Paused:
      return 'warning';
    case SimulationStatus.NotStarted:
    case SimulationStatus.Ready:
      return 'neutral';
  }
}

/**
 * WORKSIM Student Portal serving as the entry point before entering the virtual desktop workplace.
 */
export function StudentDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const startNewSession = useSimulationStore((state) => state.startNewSession);
  const pushToast = useToastStore((state) => state.pushToast);

  const [selectedTrack, setSelectedTrack] = useState<SimulationTrack | null>(
    null,
  );
  const [selectedReleasedDetail, setSelectedReleasedDetail] =
    useState<StudentReleasedAssessmentDetail | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const overviewResult = useMemo(() => {
    if (!user) {
      return { ok: false as const, error: 'Active session not found.' };
    }
    try {
      const data = getStudentPortalOverview(user, user.id);
      return { ok: true as const, data };
    } catch (err) {
      return {
        ok: false as const,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to load student workspace.',
      };
    }
  }, [user]);

  if (!overviewResult.ok) {
    return (
      <AppShell sectionTitle="Student Portal">
        <Alert tone="error" title="Access Denied">
          {overviewResult.error}
        </Alert>
      </AppShell>
    );
  }

  const {
    student,
    profile,
    classGroup,
    assignedTeacher,
    assignedTracks,
    allowStudentTrackSelection,
    activeEngineSessions,
    completedCount,
    historyRows,
    assessments,
    feedback,
  } = overviewResult.data;

  const selectedScenario = selectedTrack
    ? scenarioService.getDefaultScenarioForTrack(selectedTrack)
    : null;
  const selectedTrackCatalog = selectedTrack
    ? TRACK_CATALOG[selectedTrack]
    : null;
  const isSelectedTrackAssigned = selectedTrack
    ? assignedTracks.includes(selectedTrack)
    : false;

  function handleConfirmStartSimulation() {
    if (!user || !selectedTrack) return;
    setStartError(null);
    const created = startNewSession(user, user.id, selectedTrack);
    if (!created) {
      const err =
        useSimulationStore.getState().errorMessage ??
        'Unable to initialize simulation.';
      setStartError(err);
      return;
    }
    setSelectedTrack(null);
    pushToast({
      title: 'Simulation Session Ready',
      description: `Entering ${formatTrackLabel(selectedTrack)} virtual desktop.`,
      tone: 'success',
    });
    navigate(`/student/workspace/${created.sessionId}`);
  }

  const tracksToPresent: readonly SimulationTrack[] = [
    SimulationTrack.IT,
    SimulationTrack.Business,
  ];

  return (
    <AppShell sectionTitle="Student Portal">
      <div className="space-y-6">
        {/* Welcome & Profile Banner */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {profile.cohortLabel}
              {classGroup ? ` · ${classGroup.code} — ${classGroup.name}` : ''}
            </p>
            <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
              Welcome back, {student.displayName}
            </h1>
          </div>
          <p className="text-xs font-mono text-slate-600 tabular-nums">
            Student ID: {profile.studentCode}
          </p>
        </header>

        {/* Student Profile & Key Metrics Strip */}
        <section
          aria-label="Student profile and summary"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4"
        >
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Student Profile
                </p>
                <h2 className="mt-1 text-base font-bold text-slate-900">
                  {student.displayName}
                </h2>
              </div>
              <GraduationCap
                className="h-5 w-5 text-slate-400 shrink-0"
                aria-hidden="true"
              />
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs border-t border-slate-200 pt-4">
              <div>
                <dt className="text-slate-500">Student ID</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                  {profile.studentCode}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Class Cohort</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {classGroup
                    ? `${classGroup.code} · ${classGroup.name}`
                    : 'Unassigned'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Assigned Teacher</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {assignedTeacher ? assignedTeacher.displayName : 'Pending'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Completed Simulations</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {completedCount}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Active Progress</span>
              <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="my-3">
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {activeEngineSessions.length}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {activeEngineSessions.length === 1
                  ? 'Session ready to resume'
                  : 'In-progress or paused sessions'}
              </p>
            </div>
            <p className="text-xs text-slate-500">
              {assignedTracks.length} available track(s) in {classGroup?.code ?? 'cohort'}
            </p>
          </div>

          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Released Assessments</span>
              <Award className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="my-3">
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {assessments.length}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {feedback.length} released feedback summary
              </p>
            </div>
            <p className="text-xs text-slate-500">
              Unreleased scores remain confidential
            </p>
          </div>
        </section>

        {/* Active / Resumable Simulations */}
        {activeEngineSessions.length > 0 && (
          <SurfaceCard
            title="Current Simulation Progress"
            description="Resume an unfinished workplace session where you left off."
          >
            <div className="divide-y divide-slate-200">
              {activeEngineSessions.map((session) => {
                const doneTasks = session.tasks.filter(
                  (t) => t.status === EngineTaskStatus.Completed,
                ).length;

                return (
                  <div
                    key={session.sessionId}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-blue-700">
                          {formatTrackLabel(session.track)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-slate-600">
                          {session.companyName}
                        </span>
                        <Badge tone={statusTone(session.status)}>
                          {formatSimulationStatus(session.status)}
                        </Badge>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {session.scenarioTitle}
                      </h3>
                      <div className="max-w-md">
                        <Progress
                          label={`Tasks (${doneTasks}/${session.tasks.length}) · Shift Clock ${ClockService.formatClockDisplay(session.simulatedCurrentTime)}`}
                          value={doneTasks}
                          max={session.tasks.length}
                        />
                      </div>
                    </div>

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        navigate(`/student/workspace/${session.sessionId}`)
                      }
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Resume Workspace</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>
        )}

        {/* Simulation Track Selection */}
        <section aria-label="Simulation track selection" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Simulation Tracks
              </h2>
              <p className="text-sm text-slate-600">
                {allowStudentTrackSelection
                  ? 'Select an assigned workplace simulation track to review the role briefing and enter the virtual desktop.'
                  : 'Your instructor controls track enrollment for this cohort. Launch your assigned simulation below.'}
              </p>
            </div>
            {!allowStudentTrackSelection && (
              <Badge tone="neutral">
                <Lock className="h-3 w-3 mr-1" aria-hidden="true" />
                Instructor-Locked Enrollment
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {tracksToPresent.map((track) => {
              const info = TRACK_CATALOG[track];
              const isAssigned = assignedTracks.includes(track);
              const Icon = track === SimulationTrack.IT ? Cpu : Briefcase;

              return (
                <article
                  key={track}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="h-10 w-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <Badge tone={isAssigned ? 'success' : 'neutral'}>
                        {isAssigned ? 'Assigned to You' : 'Not Assigned'}
                      </Badge>
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-slate-900">
                      {info.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {info.fictionalCompany} · {info.defaultRole}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      {info.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500">
                      {isAssigned
                        ? 'Ready to initialize'
                        : 'Requires instructor assignment'}
                    </span>
                    <Button
                      variant={isAssigned ? 'primary' : 'outline'}
                      size="sm"
                      disabled={!isAssigned}
                      onClick={() => {
                        setStartError(null);
                        setSelectedTrack(track);
                      }}
                    >
                      <span>Select {info.title}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Simulation History & Released Feedback */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <SurfaceCard
              title="Simulation History"
              description="Completed and in-progress runs. Scores remain hidden until released by your instructor."
            >
              <DataTable<StudentSimulationHistoryRow>
                rows={historyRows}
                getRowKey={(row) => row.sessionId}
                emptyTitle="No simulation history yet"
                emptyDescription="Start your first IT WORKSIM or Business WORKSIM session above."
                columns={[
                  {
                    key: 'track',
                    header: 'Track & Scenario',
                    render: (row) => (
                      <div>
                        <p className="text-xs font-semibold text-blue-700">
                          {formatTrackLabel(row.track)}
                        </p>
                        <p className="font-medium text-slate-900">
                          {row.scenarioTitle}
                        </p>
                        {row.teacherFeedback && (
                          <p className="mt-1 text-xs text-slate-600">
                            Feedback: {row.teacherFeedback}
                          </p>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'date',
                    header: 'Completion Date',
                    render: (row) => (
                      <span className="text-xs text-slate-600 tabular-nums">
                        {row.completionDate
                          ? formatShortDate(row.completionDate)
                          : 'In progress'}
                      </span>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'Assessment',
                    render: (row) => (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          tone={
                            row.assessmentStatus === 'Released'
                              ? 'success'
                              : row.assessmentStatus === 'Pending Release'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {row.assessmentStatus}
                        </Badge>
                        {row.wasAdjusted && row.assessmentStatus === 'Released' && (
                          <Badge tone="info">Adjusted</Badge>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'score',
                    header: 'Score',
                    align: 'right',
                    render: (row) =>
                      row.releasedScore !== null && row.maxScore !== null ? (
                        <div className="flex items-center justify-end gap-2">
                          <div className="text-right">
                            <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                              {row.releasedScore}/{row.maxScore}
                            </span>
                            {row.wasAdjusted && row.originalScore !== null && (
                              <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                                Orig {row.originalScore}/{row.maxScore}
                              </p>
                            )}
                          </div>
                          {row.releasedDetail && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setSelectedReleasedDetail(row.releasedDetail)
                              }
                            >
                              <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Breakdown</span>
                            </Button>
                          )}
                        </div>
                      ) : row.canResume ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            navigate(`/student/workspace/${row.sessionId}`)
                          }
                        >
                          Resume
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {row.assessmentStatus === 'Pending Release'
                            ? 'Confidential'
                            : '—'}
                        </span>
                      ),
                  },
                ]}
              />
            </SurfaceCard>
          </div>

          <div className="lg:col-span-4">
            <SurfaceCard
              title="Recent Feedback"
              description="Instructor coaching notes from released assessments."
            >
              {feedback.length === 0 ? (
                <EmptyState
                  icon={<FolderCheck className="h-5 w-5" aria-hidden="true" />}
                  title="No released feedback yet"
                  description="Instructor notes appear here once an assessment is released."
                />
              ) : (
                <div className="divide-y divide-slate-200">
                  {feedback.map((item) => {
                    const matchingAssessment = assessments.find(
                      (a) => a.id === item.assessmentId,
                    );
                    const matchingRow = historyRows.find(
                      (r) => r.sessionId === item.sessionId,
                    );
                    return (
                      <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-800">
                            {matchingAssessment
                              ? formatTrackLabel(matchingAssessment.track)
                              : 'Assessment'}
                          </span>
                          <span className="tabular-nums">
                            {formatShortDate(item.createdAt)}
                          </span>
                        </div>
                        {item.summary && (
                          <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                            {item.summary}
                          </p>
                        )}
                        {item.strengths.length > 0 && (
                          <p className="mt-2 text-xs text-emerald-800 flex items-center gap-1.5">
                            <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{item.strengths[0]}</span>
                          </p>
                        )}
                        {matchingRow?.releasedDetail && (
                          <button
                            type="button"
                            className="mt-2 text-xs font-medium text-blue-700 hover:text-blue-800 underline"
                            onClick={() =>
                              setSelectedReleasedDetail(matchingRow.releasedDetail)
                            }
                          >
                            View full assessment & breakdown
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>
          </div>
        </div>
      </div>

      {/* Simulation Briefing & Start Flow Modal */}
      <Modal
        isOpen={selectedTrack !== null}
        onClose={() => setSelectedTrack(null)}
        title={
          selectedTrackCatalog
            ? `${selectedTrackCatalog.title} — Workplace Briefing`
            : 'Workplace Briefing'
        }
        description="Review your role, fictional employer, and shift expectations before launching the virtual desktop."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setSelectedTrack(null)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!isSelectedTrackAssigned}
              onClick={handleConfirmStartSimulation}
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Start Simulation</span>
            </Button>
          </>
        }
      >
        {selectedTrackCatalog && selectedScenario && (
          <div className="space-y-5">
            {startError && (
              <Alert tone="error" title="Cannot Start Session">
                {startError}
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm">
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Simulated Company</span>
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {selectedScenario.company}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Assigned Role</span>
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {selectedScenario.role}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Reporting Manager</p>
                <p className="mt-1 font-medium text-slate-800">
                  {selectedScenario.manager}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Simulated Shift Window</p>
                <p className="mt-1 font-mono text-xs font-medium text-slate-800 tabular-nums">
                  {ClockService.formatClockDisplay(
                    selectedScenario.simulatedStartTime,
                  )}{' '}
                  –{' '}
                  {ClockService.formatClockDisplay(
                    selectedScenario.simulatedEndTime,
                  )}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Scenario Description
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {selectedScenario.description}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Simulation Expectations
              </h3>
              <ul className="mt-2 space-y-2">
                {selectedTrackCatalog.expectations.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-slate-700"
                  >
                    <CheckCircle2
                      className="h-4 w-4 text-blue-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>

      {/* Transparent Released Assessment Breakdown Modal */}
      <Modal
        isOpen={selectedReleasedDetail !== null}
        onClose={() => setSelectedReleasedDetail(null)}
        title={
          selectedReleasedDetail
            ? `${formatTrackLabel(selectedReleasedDetail.track)} — Released Assessment`
            : 'Released Assessment'
        }
        description={selectedReleasedDetail?.scenarioTitle}
        size="lg"
        footer={
          <Button
            variant="primary"
            onClick={() => setSelectedReleasedDetail(null)}
          >
            Close
          </Button>
        }
      >
        {selectedReleasedDetail && (
          <div className="space-y-5">
            {/* Score Summary (Original vs Final) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <p className="text-xs text-slate-500">Original Automated Score</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {selectedReleasedDetail.originalTotalScore}/
                  {selectedReleasedDetail.maxScore}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  {selectedReleasedDetail.wasAdjusted
                    ? 'Adjusted Final Score'
                    : 'Final Score'}
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
                  {selectedReleasedDetail.finalTotalScore}/
                  {selectedReleasedDetail.maxScore}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Review Outcome</p>
                <div className="mt-1.5">
                  <Badge
                    tone={selectedReleasedDetail.wasAdjusted ? 'info' : 'success'}
                  >
                    {selectedReleasedDetail.wasAdjusted
                      ? 'Instructor Adjusted'
                      : 'Verified Baseline'}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Adjustment Explanations */}
            {selectedReleasedDetail.wasAdjusted &&
              selectedReleasedDetail.adjustments.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Instructor Score Adjustments & Explanations
                  </h3>
                  <div className="space-y-2">
                    {selectedReleasedDetail.adjustments.map((adj) => (
                      <div
                        key={adj.id}
                        className="border border-blue-200 bg-blue-50/50 rounded-lg p-3 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {adj.competencyName}
                          </span>
                          <span className="font-mono font-semibold text-blue-800 tabular-nums">
                            {adj.originalCompetencyScore} →{' '}
                            {adj.revisedCompetencyScore}
                          </span>
                        </div>
                        <p className="text-slate-800">
                          <span className="font-semibold">Reason:</span>{' '}
                          {adj.reason}
                        </p>
                        <p className="text-slate-600">
                          <span className="font-semibold">Explanation:</span>{' '}
                          {adj.supportingExplanation}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Reviewed by {adj.teacherName} ·{' '}
                          {formatShortDate(adj.timestamp)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Instructor Feedback */}
            {(selectedReleasedDetail.feedback.generalFeedback ||
              selectedReleasedDetail.feedback.strengths.length > 0 ||
              selectedReleasedDetail.feedback.improvementRecommendations.length >
                0) && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Instructor Feedback
                </h3>
                {selectedReleasedDetail.feedback.generalFeedback && (
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {selectedReleasedDetail.feedback.generalFeedback}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {selectedReleasedDetail.feedback.strengths.length > 0 && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                      <p className="font-semibold text-emerald-900">Strengths</p>
                      <ul className="mt-1.5 space-y-1 list-disc list-inside text-emerald-800">
                        {selectedReleasedDetail.feedback.strengths.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selectedReleasedDetail.feedback.improvementRecommendations
                    .length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                      <p className="font-semibold text-amber-900">
                        Improvement Recommendations
                      </p>
                      <ul className="mt-1.5 space-y-1 list-disc list-inside text-amber-800">
                        {selectedReleasedDetail.feedback.improvementRecommendations.map(
                          (item) => (
                            <li key={item}>{item}</li>
                          ),
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Competency Breakdown */}
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Competency Breakdown & Evidence
              </h3>
              <div className="space-y-3">
                {selectedReleasedDetail.competencies.map((comp) => (
                  <div
                    key={comp.competencyId}
                    className="border border-slate-200 rounded-lg p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {comp.name} ({comp.weightPercent}%)
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {comp.effectiveScore}/{comp.maxPoints}
                        {comp.wasAdjusted
                          ? ` (Orig ${comp.originalScore}/${comp.maxPoints})`
                          : ''}
                      </span>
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
                    {comp.competencyFeedback && (
                      <p className="text-xs text-blue-800 bg-blue-50 px-2.5 py-1.5 rounded">
                        Instructor note: {comp.competencyFeedback}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}

