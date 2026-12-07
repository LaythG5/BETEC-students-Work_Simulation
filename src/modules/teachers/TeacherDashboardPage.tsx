import { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CheckSquare,
  ClipboardCheck,
  Eye,
  Filter,
  Lock,
  Search,
  Square,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  DataTable,
  EmptyState,
  Input,
  Progress,
  SurfaceCard,
  Tabs,
  useToastStore,
} from '@/src/components/ui';
import { AssessmentReviewStatus } from '@/src/modules/assessment';
import {
  LiveMonitoringRow,
  ReviewQueueRow,
  getTeacherFullPortalOverview,
  getTeacherStudentDetail,
  setClassTrackSelectionPolicy,
  toggleStudentTrackEnrollment,
  toggleTrackForAuthorizedClass,
} from '@/src/modules/teachers/teacherService';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus, SimulationTrack } from '@/src/types';
import {
  formatShortDate,
  formatSimulationStatus,
  formatTrackLabel,
} from '@/src/utils/format';
import {
  TeacherReviewWorkspace,
  formatReviewStatusLabel,
  reviewStatusTone,
} from './components/TeacherReviewWorkspace';

type TeacherPortalTab = 'overview' | 'classes' | 'queue' | 'student-review';

function simulationTone(status: SimulationStatus) {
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
 * WORKSIM Teacher Portal — separate professional faculty interface outside the
 * student virtual desktop for class assignment, real-time monitoring, evidence
 * inspection, structured feedback, and documented score review.
 */
export function TeacherDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const pushToast = useToastStore((state) => state.pushToast);

  const [refreshTick, setRefreshTick] = useState(0);
  const [activeTab, setActiveTab] = useState<TeacherPortalTab>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState<'ALL' | SimulationTrack>('ALL');
  const [reviewFilter, setReviewFilter] = useState<
    'ALL' | AssessmentReviewStatus
  >('ALL');

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const overviewResult = useMemo(() => {
    void refreshTick;
    if (!user) {
      return { ok: false as const, error: 'Active session not found.' };
    }
    try {
      const data = getTeacherFullPortalOverview(user);
      return { ok: true as const, data };
    } catch (err) {
      return {
        ok: false as const,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to load instructor workspace.',
      };
    }
  }, [user, refreshTick]);

  const authorizedStudents = useMemo(() => {
    if (!overviewResult.ok) return [];
    return overviewResult.data.assignedClasses.flatMap((cls) =>
      cls.students.map((st) => ({
        classCode: cls.classGroup.code,
        user: st.user,
        profile: st.profile,
      })),
    );
  }, [overviewResult]);

  const effectiveStudentId = useMemo(() => {
    if (
      selectedStudentId &&
      authorizedStudents.some((s) => s.user.id === selectedStudentId)
    ) {
      return selectedStudentId;
    }
    return authorizedStudents[0]?.user.id ?? '';
  }, [authorizedStudents, selectedStudentId]);

  const studentDetailResult = useMemo(() => {
    void refreshTick;
    if (!user || !effectiveStudentId || activeTab !== 'student-review') {
      return null;
    }
    try {
      return {
        ok: true as const,
        data: getTeacherStudentDetail(user, effectiveStudentId),
      };
    } catch (err) {
      return {
        ok: false as const,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to load student review record.',
      };
    }
  }, [user, effectiveStudentId, activeTab, refreshTick]);

  if (!overviewResult.ok) {
    return (
      <AppShell sectionTitle="Instructor Portal">
        <Alert tone="error" title="Access Denied">
          {overviewResult.error}
        </Alert>
      </AppShell>
    );
  }

  const overview = overviewResult.data;
  const { metrics, liveMonitoringRows, reviewQueueRows, assignedClasses } =
    overview;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredLiveRows = liveMonitoringRows.filter((row) => {
    const matchesTrack = trackFilter === 'ALL' || row.track === trackFilter;
    const matchesQuery =
      !normalizedQuery ||
      row.studentName.toLowerCase().includes(normalizedQuery) ||
      row.studentCode.toLowerCase().includes(normalizedQuery) ||
      row.scenarioTitle.toLowerCase().includes(normalizedQuery);
    return matchesTrack && matchesQuery;
  });

  const filteredQueueRows = reviewQueueRows.filter((row) => {
    const matchesTrack = trackFilter === 'ALL' || row.track === trackFilter;
    const matchesReview =
      reviewFilter === 'ALL' || row.reviewStatus === reviewFilter;
    const matchesQuery =
      !normalizedQuery ||
      row.studentName.toLowerCase().includes(normalizedQuery) ||
      row.studentCode.toLowerCase().includes(normalizedQuery) ||
      row.scenarioTitle.toLowerCase().includes(normalizedQuery);
    return matchesTrack && matchesReview && matchesQuery;
  });

  function openStudentReview(studentId: string, sessionId?: string) {
    setSelectedStudentId(studentId);
    setSelectedSessionId(sessionId ?? null);
    setActiveTab('student-review');
  }

  function handleToggleClassTrack(classGroupId: string, track: SimulationTrack) {
    if (!user) return;
    try {
      const updated = toggleTrackForAuthorizedClass(user, classGroupId, track);
      setErrorBanner(null);
      pushToast({
        title: 'Class Track Assignment Updated',
        description: `${updated.code}: ${
          updated.assignedTracks.length > 0
            ? updated.assignedTracks.map(formatTrackLabel).join(', ')
            : 'No tracks assigned'
        }`,
        tone: 'success',
      });
      setRefreshTick((prev) => prev + 1);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to update class tracks.',
      );
    }
  }

  function handleToggleTrackPolicy(classGroupId: string, currentValue?: boolean) {
    if (!user) return;
    const nextAllow = currentValue === false;
    try {
      const updated = setClassTrackSelectionPolicy(user, classGroupId, nextAllow);
      setErrorBanner(null);
      pushToast({
        title: 'Track Selection Policy Updated',
        description: `${updated.code}: ${
          nextAllow
            ? 'Students may freely select among class-assigned tracks.'
            : 'Track access locked to per-student instructor assignments.'
        }`,
        tone: 'success',
      });
      setRefreshTick((prev) => prev + 1);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to update track policy.',
      );
    }
  }

  function handleToggleStudentTrack(
    classGroupId: string,
    studentId: string,
    studentName: string,
    track: SimulationTrack,
  ) {
    if (!user) return;
    try {
      toggleStudentTrackEnrollment(user, classGroupId, studentId, track);
      setErrorBanner(null);
      pushToast({
        title: 'Student Track Assignment Updated',
        description: `Updated ${formatTrackLabel(track)} assignment for ${studentName}.`,
        tone: 'success',
      });
      setRefreshTick((prev) => prev + 1);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to update student enrollment.',
      );
    }
  }

  const portalTabs = [
    { id: 'overview', label: 'Overview & Live Monitoring' },
    { id: 'classes', label: `Classes & Assignments (${assignedClasses.length})` },
    {
      id: 'queue',
      label: `Review Queue (${reviewQueueRows.length})`,
    },
    { id: 'student-review', label: 'Individual Student Review' },
  ];

  return (
    <AppShell sectionTitle="Teacher Portal">
      <div className="space-y-6">
        {/* Instructor Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {overview.profile.department} · Authorized Cohorts Only
            </p>
            <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
              {overview.teacher.displayName}
            </h1>
          </div>
          <p className="text-xs font-mono text-slate-600 tabular-nums">
            Faculty ID: {overview.profile.facultyCode}
          </p>
        </header>

        {errorBanner && (
          <Alert tone="error" title="Action Blocked">
            {errorBanner}
          </Alert>
        )}

        {/* KPI Dashboard Strip */}
        <section
          aria-label="Instructor dashboard summary"
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3"
        >
          {[
            {
              label: 'Assigned Students',
              value: String(metrics.totalStudents),
              sub: `${assignedClasses.length} class cohort(s)`,
            },
            {
              label: 'Active Simulations',
              value: String(metrics.activeSimulationsCount),
              sub: 'Live engine & active runs',
            },
            {
              label: 'Completed Runs',
              value: String(metrics.completedSimulationsCount),
              sub: 'Submitted or assessed',
            },
            {
              label: 'Average Score',
              value:
                metrics.averageAssessmentScore !== null
                  ? `${metrics.averageAssessmentScore}`
                  : '—',
              sub:
                metrics.averageAssessmentScore !== null
                  ? 'Out of 100 pts'
                  : 'No finalized scores',
            },
            {
              label: 'Needs Review',
              value: String(metrics.studentsRequiringReviewCount),
              sub: 'Student(s) awaiting sign-off',
            },
            {
              label: 'IT WORKSIM',
              value: String(metrics.itParticipationCount),
              sub: 'Participating students',
            },
            {
              label: 'Business WORKSIM',
              value: String(metrics.businessParticipationCount),
              sub: 'Participating students',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
            >
              <p className="text-[11px] font-medium text-slate-500">
                {kpi.label}
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {kpi.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{kpi.sub}</p>
            </div>
          ))}
        </section>

        {/* Primary Teacher Portal Navigation */}
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <Tabs
              items={portalTabs}
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as TeacherPortalTab)}
              ariaLabel="Teacher portal sections"
            />
          </div>

          {activeTab !== 'student-review' && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
              <p className="text-xs font-medium text-slate-600">
                Showing {overview.assignedClasses.length} authorized cohort(s) ·{' '}
                <span className="font-mono tabular-nums">
                  {filteredLiveRows.length}
                </span>{' '}
                active ·{' '}
                <span className="font-mono tabular-nums">
                  {filteredQueueRows.length}
                </span>{' '}
                in review queue
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="w-64">
                  <Input
                    aria-label="Search students or scenarios"
                    placeholder="Search student or scenario..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter by simulation track"
                  className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 shrink-0"
                  value={trackFilter}
                  onChange={(e) =>
                    setTrackFilter(e.target.value as 'ALL' | SimulationTrack)
                  }
                >
                  <option value="ALL">All Tracks</option>
                  <option value={SimulationTrack.IT}>IT WORKSIM</option>
                  <option value={SimulationTrack.Business}>Business WORKSIM</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* TAB 1: OVERVIEW & LIVE MONITORING */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <SurfaceCard
              title="Live Simulation Monitoring"
              description="Real-time status of active student simulations in your assigned classes. Displays only verified actions and events recorded by the engine."
              actions={
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Activity className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span className="tabular-nums">
                    {filteredLiveRows.length} active session(s)
                  </span>
                </div>
              }
            >
              {filteredLiveRows.length === 0 ? (
                <EmptyState
                  icon={<Activity className="h-5 w-5" aria-hidden="true" />}
                  title="No active simulations running"
                  description="Active student sessions appear here as students start or resume simulations in your assigned classes."
                />
              ) : (
                <div className="divide-y divide-slate-200">
                  {filteredLiveRows.map((row: LiveMonitoringRow) => (
                    <div
                      key={row.sessionId}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-sm text-slate-900">
                            {row.studentName}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {row.studentCode}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold text-blue-700">
                            {formatTrackLabel(row.track)}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-700 tabular-nums">
                            Clock: {row.simulatedCurrentTime}
                          </span>
                          <Badge tone={simulationTone(row.status)}>
                            {formatSimulationStatus(row.status)}
                          </Badge>
                        </div>

                        <p className="text-xs text-slate-700">
                          <span className="font-semibold">Current Task:</span>{' '}
                          {row.currentTaskTitle}
                        </p>

                        {row.totalTasksCount > 0 && (
                          <div className="max-w-md">
                            <Progress
                              label={`Task Progress (${row.completedTasksCount}/${row.totalTasksCount})`}
                              value={row.completedTasksCount}
                              max={row.totalTasksCount}
                            />
                          </div>
                        )}

                        {row.recentMeaningfulActions.length > 0 && (
                          <div className="text-xs text-slate-600 space-y-1 pt-1">
                            <p className="font-semibold text-slate-700">
                              Recent Recorded Actions:
                            </p>
                            <ul className="space-y-0.5">
                              {row.recentMeaningfulActions.map((act) => (
                                <li
                                  key={act.id}
                                  className="flex items-center gap-2"
                                >
                                  <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                                    [{act.timestamp}]
                                  </span>
                                  <span className="truncate">{act.summary}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <div className="flex sm:flex-row lg:flex-col items-end justify-between gap-2 shrink-0">
                        <div className="text-right">
                          <p className="text-[11px] text-slate-500">
                            Provisional Assessment
                          </p>
                          <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {row.provisionalScore !== null &&
                            row.provisionalMaxScore !== null
                              ? `${row.provisionalScore}/${row.provisionalMaxScore}`
                              : 'Pending activity'}
                          </p>
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            openStudentReview(row.studentId, row.sessionId)
                          }
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Inspect Student</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>

            {/* Quick Pending Reviews Preview */}
            <SurfaceCard
              title="Submissions Awaiting Instructor Review"
              description="Completed or submitted simulations ready for evidence verification, feedback, and release."
              actions={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('queue')}
                >
                  View Full Review Queue
                </Button>
              }
            >
              <DataTable<ReviewQueueRow>
                rows={filteredQueueRows.slice(0, 5)}
                getRowKey={(row) => row.sessionId}
                emptyTitle="No finalized submissions yet"
                emptyDescription="Completed student simulations will appear here for Teacher-in-the-Loop review."
                columns={[
                  {
                    key: 'student',
                    header: 'Student',
                    render: (row) => (
                      <div>
                        <p className="font-semibold text-slate-900">
                          {row.studentName}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          {row.classCode} · {row.studentCode}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'track',
                    header: 'Track & Scenario',
                    render: (row) => (
                      <div>
                        <p className="text-xs font-semibold text-blue-700">
                          {formatTrackLabel(row.track)}
                        </p>
                        <p className="text-xs text-slate-700">
                          {row.scenarioTitle}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'review',
                    header: 'Review Status',
                    render: (row) => (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={reviewStatusTone(row.reviewStatus)}>
                          {formatReviewStatusLabel(row.reviewStatus)}
                        </Badge>
                        <Badge tone={row.scoreReleased ? 'success' : 'neutral'}>
                          {row.scoreReleased ? 'Released' : 'Confidential'}
                        </Badge>
                      </div>
                    ),
                  },
                  {
                    key: 'score',
                    header: 'Score',
                    align: 'right',
                    render: (row) => (
                      <div className="font-mono text-xs tabular-nums">
                        <span className="font-bold text-slate-900">
                          {row.effectiveScore}/{row.maxScore}
                        </span>
                        {row.wasAdjusted && (
                          <p className="text-[11px] text-slate-500">
                            Orig {row.originalScore}
                          </p>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'action',
                    header: '',
                    align: 'right',
                    render: (row) => (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          openStudentReview(row.studentId, row.sessionId)
                        }
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Review</span>
                      </Button>
                    ),
                  },
                ]}
              />
            </SurfaceCard>
          </div>
        )}

        {/* TAB 2: CLASSES & ASSIGNMENTS */}
        {activeTab === 'classes' && (
          <div className="space-y-6">
            {assignedClasses.length === 0 ? (
              <SurfaceCard title="No Assigned Classes">
                <EmptyState
                  icon={<Users className="h-5 w-5" aria-hidden="true" />}
                  title="No classes assigned to your profile"
                  description="Contact an administrator to assign cohorts to your instructor account."
                />
              </SurfaceCard>
            ) : (
              assignedClasses.map(({ classGroup, students }) => {
                const allowChoice = classGroup.allowStudentTrackSelection !== false;
                const filteredStudents = students.filter((item) => {
                  if (!normalizedQuery) return true;
                  return (
                    item.user.displayName.toLowerCase().includes(normalizedQuery) ||
                    item.profile.studentCode
                      .toLowerCase()
                      .includes(normalizedQuery) ||
                    item.user.email.toLowerCase().includes(normalizedQuery)
                  );
                });

                return (
                  <SurfaceCard
                    key={classGroup.id}
                    title={`${classGroup.code} · ${classGroup.name}`}
                    description={`${classGroup.academicTerm} · ${students.length} enrolled student(s) · Student track selection: ${
                      allowChoice ? 'Enabled' : 'Restricted to per-student assignment'
                    }`}
                    actions={
                      <div className="flex flex-wrap items-center gap-2">
                        {[SimulationTrack.IT, SimulationTrack.Business].map(
                          (track) => {
                            const assigned =
                              classGroup.assignedTracks.includes(track);
                            return (
                              <Button
                                key={track}
                                variant={assigned ? 'secondary' : 'outline'}
                                size="sm"
                                onClick={() =>
                                  handleToggleClassTrack(classGroup.id, track)
                                }
                                aria-pressed={assigned}
                              >
                                {assigned ? (
                                  <CheckSquare
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Square
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>Assign {formatTrackLabel(track)}</span>
                              </Button>
                            );
                          },
                        )}

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleToggleTrackPolicy(
                              classGroup.id,
                              classGroup.allowStudentTrackSelection,
                            )
                          }
                        >
                          {allowChoice ? (
                            <Unlock
                              className="h-3.5 w-3.5 text-emerald-700"
                              aria-hidden="true"
                            />
                          ) : (
                            <Lock
                              className="h-3.5 w-3.5 text-amber-700"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {allowChoice
                              ? 'Student Choice: Allowed'
                              : 'Student Choice: Locked'}
                          </span>
                        </Button>
                      </div>
                    }
                  >
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                            <th className="py-2.5 pr-4">Student</th>
                            <th className="py-2.5 px-3">ID</th>
                            <th className="py-2.5 px-3">Track Assignments</th>
                            <th className="py-2.5 px-3">Simulation Status</th>
                            <th className="py-2.5 px-3">Review Status</th>
                            <th className="py-2.5 pl-3 text-right">Profile</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-sm">
                          {filteredStudents.map((item) => {
                            const primarySession = item.sessions[0];
                            return (
                              <tr
                                key={item.user.id}
                                className="hover:bg-slate-50"
                              >
                                <td className="py-3 pr-4">
                                  <p className="font-semibold text-slate-900">
                                    {item.user.displayName}
                                  </p>
                                  <p className="text-xs font-mono text-slate-500">
                                    {item.user.email}
                                  </p>
                                </td>
                                <td className="py-3 px-3 font-mono text-xs text-slate-600 tabular-nums">
                                  {item.profile.studentCode}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {[
                                      SimulationTrack.IT,
                                      SimulationTrack.Business,
                                    ].map((track) => {
                                      const enrolled =
                                        item.profile.enrolledTracks.includes(
                                          track,
                                        );
                                      return (
                                        <button
                                          key={track}
                                          type="button"
                                          onClick={() =>
                                            handleToggleStudentTrack(
                                              classGroup.id,
                                              item.user.id,
                                              item.user.displayName,
                                              track,
                                            )
                                          }
                                          className={`px-2 py-1 rounded border text-[11px] font-medium transition-colors ${
                                            enrolled
                                              ? 'bg-slate-900 text-white border-slate-900'
                                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                                          }`}
                                          aria-pressed={enrolled}
                                          title={`Toggle ${formatTrackLabel(track)} for ${item.user.displayName}`}
                                        >
                                          {track === SimulationTrack.IT
                                            ? 'IT'
                                            : 'Business'}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-xs">
                                  {primarySession ? (
                                    <div className="flex items-center gap-1.5">
                                      <Badge
                                        tone={simulationTone(
                                          primarySession.status,
                                        )}
                                      >
                                        {formatSimulationStatus(
                                          primarySession.status,
                                        )}
                                      </Badge>
                                      <span className="text-slate-500 tabular-nums">
                                        {item.activeCount} active ·{' '}
                                        {item.completedCount} done
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-500">
                                      Not Started
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-xs">
                                  {item.reviewPendingCount > 0 ? (
                                    <Badge tone="warning">
                                      {item.reviewPendingCount} Pending Review
                                    </Badge>
                                  ) : item.completedCount > 0 ? (
                                    <Badge tone="success">Reviewed</Badge>
                                  ) : (
                                    <span className="text-slate-500">—</span>
                                  )}
                                </td>
                                <td className="py-3 pl-3 text-right">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      openStudentReview(item.user.id)
                                    }
                                  >
                                    <UserCheck
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Open Profile</span>
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </SurfaceCard>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: ASSESSMENT REVIEW QUEUE */}
        {activeTab === 'queue' && (
          <SurfaceCard
            title="Teacher-in-the-Loop Assessment Review Queue"
            description="Inspect student deliverables, document score adjustments, write coaching feedback, and release finalized assessments."
            actions={
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <select
                  aria-label="Filter by review workflow state"
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
                  value={reviewFilter}
                  onChange={(e) =>
                    setReviewFilter(
                      e.target.value as 'ALL' | AssessmentReviewStatus,
                    )
                  }
                >
                  <option value="ALL">All Review States</option>
                  <option value={AssessmentReviewStatus.NOT_REVIEWED}>
                    Not Reviewed
                  </option>
                  <option value={AssessmentReviewStatus.UNDER_REVIEW}>
                    Under Review
                  </option>
                  <option value={AssessmentReviewStatus.REVIEWED}>
                    Reviewed
                  </option>
                  <option value={AssessmentReviewStatus.ADJUSTED}>
                    Adjusted
                  </option>
                </select>
              </div>
            }
          >
            <DataTable<ReviewQueueRow>
              rows={filteredQueueRows}
              getRowKey={(row) => row.sessionId}
              emptyTitle="No matching submissions in queue"
              emptyDescription="Adjust filters or wait for students to complete a simulation run."
              columns={[
                {
                  key: 'student',
                  header: 'Student',
                  render: (row) => (
                    <div>
                      <p className="font-semibold text-slate-900">
                        {row.studentName}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {row.classCode} · {row.studentCode}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'scenario',
                  header: 'Track & Scenario',
                  render: (row) => (
                    <div>
                      <p className="text-xs font-semibold text-blue-700">
                        {formatTrackLabel(row.track)}
                      </p>
                      <p className="text-xs text-slate-800">
                        {row.scenarioTitle}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'submitted',
                  header: 'Submitted',
                  render: (row) => (
                    <span className="text-xs text-slate-600 tabular-nums">
                      {row.submittedAt
                        ? formatShortDate(row.submittedAt)
                        : '—'}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Review State',
                  render: (row) => (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={reviewStatusTone(row.reviewStatus)}>
                        {formatReviewStatusLabel(row.reviewStatus)}
                      </Badge>
                      <Badge tone={row.scoreReleased ? 'success' : 'warning'}>
                        {row.scoreReleased ? 'Released' : 'Pending Release'}
                      </Badge>
                    </div>
                  ),
                },
                {
                  key: 'scores',
                  header: 'Original / Effective',
                  align: 'right',
                  render: (row) => (
                    <div className="font-mono text-xs tabular-nums">
                      <span className="font-bold text-slate-900">
                        {row.effectiveScore}/{row.maxScore}
                      </span>
                      {row.wasAdjusted ? (
                        <p className="text-[11px] text-blue-700">
                          Orig {row.originalScore}/{row.maxScore}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-500">Baseline</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'action',
                  header: '',
                  align: 'right',
                  render: (row) => (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        openStudentReview(row.studentId, row.sessionId)
                      }
                    >
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Review</span>
                    </Button>
                  ),
                },
              ]}
            />
          </SurfaceCard>
        )}

        {/* TAB 4: INDIVIDUAL STUDENT REVIEW WORKBENCH */}
        {activeTab === 'student-review' && (
          <div className="space-y-4">
            {authorizedStudents.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="teacher-student-picker"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Inspecting Authorized Student:
                  </label>
                  <select
                    id="teacher-student-picker"
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-900"
                    value={effectiveStudentId}
                    onChange={(e) => {
                      setSelectedStudentId(e.target.value);
                      setSelectedSessionId(null);
                    }}
                  >
                    {authorizedStudents.map((st) => (
                      <option key={st.user.id} value={st.user.id}>
                        {st.user.displayName} ({st.profile.studentCode} ·{' '}
                        {st.classCode})
                      </option>
                    ))}
                  </select>
                </div>

                <Search className="h-4 w-4 text-slate-400 hidden sm:block" aria-hidden="true" />
              </div>
            )}

            {!studentDetailResult ? (
              <EmptyState
                title="No students available"
                description="No authorized students are assigned to your classes yet."
              />
            ) : !studentDetailResult.ok ? (
              <Alert tone="error" title="Authorization Blocked">
                {studentDetailResult.error}
              </Alert>
            ) : (
              user && (
                <TeacherReviewWorkspace
                  actor={user}
                  detail={studentDetailResult.data}
                  initialSessionId={selectedSessionId}
                  onBackToList={() => setActiveTab('overview')}
                  onMutated={() => setRefreshTick((prev) => prev + 1)}
                />
              )
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

