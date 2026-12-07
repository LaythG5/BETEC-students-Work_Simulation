import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Layers,
  ShieldAlert,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Tabs,
  Textarea,
  useToastStore,
} from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { ClockService, useSimulationStore } from '../../core';
import {
  evaluateDesktopFailureHandling,
  getUnlockedItTickets,
  summarizeTicketCounts,
  validateItFinalShiftReport,
} from '../itRules';
import { NEXA_IT_EMPLOYEES } from '../itSeedData';
import { useItWorkspaceStore } from '../itWorkspaceStore';
import { ItTicket, ItTicketPriority, ItTicketStatus } from '../types';

type HelpDeskTab = 'tickets' | 'group' | 'shift-report';

function priorityTone(priority: ItTicketPriority) {
  switch (priority) {
    case 'urgent':
      return 'danger';
    case 'high':
      return 'warning';
    case 'medium':
      return 'info';
    case 'low':
      return 'neutral';
  }
}

function statusTone(status: ItTicketStatus) {
  switch (status) {
    case 'resolved':
      return 'success';
    case 'escalated':
      return 'warning';
    case 'in_progress':
    case 'waiting_on_user':
      return 'info';
    case 'open':
      return 'neutral';
  }
}

/**
 * IT Help Desk application providing ticket inbox, employee context, diagnostics,
 * multi-ticket incident grouping, escalation, work history, and 15:00 Shift Report.
 */
export function ItHelpDeskApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const recordWorkspaceAction = useSimulationStore(
    (state) => state.recordWorkspaceAction,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  const workspace = useItWorkspaceStore((state) => state.workspace);
  const initForSession = useItWorkspaceStore((state) => state.initForSession);
  const runTicketDiagnostic = useItWorkspaceStore(
    (state) => state.runTicketDiagnostic,
  );
  const updateTicketMeta = useItWorkspaceStore(
    (state) => state.updateTicketMeta,
  );
  const groupTicketsUnderIncident = useItWorkspaceStore(
    (state) => state.groupTicketsUnderIncident,
  );
  const escalateGroupedIncident = useItWorkspaceStore(
    (state) => state.escalateGroupedIncident,
  );
  const updateDeviceStatus = useItWorkspaceStore(
    (state) => state.updateDeviceStatus,
  );
  const setSoftwareRequestOutcome = useItWorkspaceStore(
    (state) => state.setSoftwareRequestOutcome,
  );
  const submitFinalShiftReport = useItWorkspaceStore(
    (state) => state.submitFinalShiftReport,
  );

  const [tab, setTab] = useState<HelpDeskTab>('tickets');
  const [statusFilter, setStatusFilter] = useState<'all' | ItTicketStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [resolutionDraft, setResolutionDraft] = useState('');
  const [escalationModalOpen, setEscalationModalOpen] = useState(false);
  const [escalationTarget, setEscalationTarget] = useState(
    'Tier 2 Hardware Engineering',
  );
  const [escalationReason, setEscalationReason] = useState('');

  // Incident grouping state
  const [selectedGroupTicketIds, setSelectedGroupTicketIds] = useState<
    string[]
  >([]);
  const [groupPriority, setGroupPriority] =
    useState<ItTicketPriority>('urgent');
  const [groupEscalateTeam, setGroupEscalateTeam] = useState(
    'Tier 2 Network Engineering',
  );
  const [groupEscalateReason, setGroupEscalateReason] = useState('');

  // Shift report state
  const [reportTotal, setReportTotal] = useState(0);
  const [reportResolved, setReportResolved] = useState(0);
  const [reportEscalated, setReportEscalated] = useState(0);
  const [reportOpen, setReportOpen] = useState(0);
  const [reportFindings, setReportFindings] = useState('');
  const [reportRecommendations, setReportRecommendations] = useState('');
  const [reportRisks, setReportRisks] = useState('');
  const [reportErrors, setReportErrors] = useState<readonly string[]>([]);

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  const elapsedMinutes = useMemo(() => {
    if (!activeState) return 0;
    return ClockService.getElapsedMinutes(
      activeState.simulatedStartTime,
      activeState.simulatedCurrentTime,
    );
  }, [activeState]);

  const clockLabel = activeState
    ? ClockService.formatClockDisplay(activeState.simulatedCurrentTime)
    : '09:00';

  const unlockedTickets = useMemo(() => {
    if (!workspace) return [];
    return getUnlockedItTickets(workspace.tickets, elapsedMinutes);
  }, [workspace, elapsedMinutes]);

  const filteredTickets = useMemo(() => {
    return unlockedTickets.filter((ticket) => {
      if (statusFilter !== 'all' && ticket.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          ticket.code.toLowerCase().includes(q) ||
          ticket.subject.toLowerCase().includes(q) ||
          ticket.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [unlockedTickets, statusFilter, searchQuery]);

  const selectedTicket: ItTicket | undefined = useMemo(() => {
    return (
      unlockedTickets.find((t) => t.id === selectedTicketId) ??
      filteredTickets[0] ??
      unlockedTickets[0]
    );
  }, [unlockedTickets, filteredTickets, selectedTicketId]);

  useEffect(() => {
    if (selectedTicket) {
      setResolutionDraft(selectedTicket.resolutionNotes);
    }
  }, [selectedTicket?.id]);

  const counts = useMemo(
    () => summarizeTicketCounts(unlockedTickets),
    [unlockedTickets],
  );

  useEffect(() => {
    if (workspace?.finalReport) {
      setReportTotal(workspace.finalReport.totalTicketsHandled);
      setReportResolved(workspace.finalReport.resolvedTickets);
      setReportEscalated(workspace.finalReport.escalatedTickets);
      setReportOpen(workspace.finalReport.openTickets);
      setReportFindings(workspace.finalReport.keyDiagnosticFindings);
      setReportRecommendations(workspace.finalReport.recommendations);
      setReportRisks(workspace.finalReport.remainingRisks);
    } else {
      setReportTotal(counts.total);
      setReportResolved(counts.resolved);
      setReportEscalated(counts.escalated);
      setReportOpen(counts.open);
    }
  }, [counts, workspace?.finalReport]);

  if (!activeState || !workspace) {
    return (
      <div className="p-6">
        <EmptyState
          title="Help Desk unavailable"
          description="Launch an IT WORKSIM session to access the support queue."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  const reporter = selectedTicket
    ? NEXA_IT_EMPLOYEES.find((e) => e.id === selectedTicket.reporterId)
    : undefined;
  const linkedDevice = selectedTicket?.deviceId
    ? workspace.devices.find((d) => d.id === selectedTicket.deviceId)
    : undefined;

  function handleRunDiagnostic(ticket: ItTicket, diagId: string) {
    const diag = ticket.availableDiagnostics.find((d) => d.id === diagId);
    if (!diag) return;
    runTicketDiagnostic(ticket.id, diagId, clockLabel);
    recordWorkspaceAction(user, {
      appId: 'app-it-helpdesk',
      actionKey: `diag:${ticket.code}:${diagId}`,
      artifactType: 'log',
      summary: `Help Desk ${ticket.code}: ${diag.label}`,
      sourceTaskId:
        ticket.code === 'IT-001'
          ? 'tsk-it-001'
          : ticket.code.startsWith('IT-002')
            ? 'tsk-it-002'
            : 'tsk-it-003',
      criteriaPoints: { 'crit-it-tech': 3 },
    });
    pushToast({
      title: `${ticket.code} Diagnostic Recorded`,
      description: diag.label,
      tone: 'info',
    });
  }

  function handlePriorityChange(ticket: ItTicket, priority: ItTicketPriority) {
    updateTicketMeta(
      ticket.id,
      { priority },
      clockLabel,
      `Priority updated to ${priority.toUpperCase()}.`,
      'status',
    );
  }

  function handleStatusChange(ticket: ItTicket, status: ItTicketStatus) {
    updateTicketMeta(
      ticket.id,
      { status },
      clockLabel,
      `Ticket status changed to ${status.replace('_', ' ')}.`,
      'status',
    );
  }

  function handleSaveResolution(ticket: ItTicket) {
    if (resolutionDraft.trim().length < 10) {
      pushToast({
        title: 'Resolution notes required',
        description: 'Document your diagnostic findings and resolution details first.',
        tone: 'warning',
      });
      return;
    }

    const updated = updateTicketMeta(
      ticket.id,
      {
        status: 'resolved',
        resolutionNotes: resolutionDraft.trim(),
      },
      clockLabel,
      `Resolved: ${resolutionDraft.trim()}`,
      'resolution',
    );

    if (ticket.code === 'IT-001') {
      if (ticket.deviceId) {
        updateDeviceStatus(ticket.deviceId, 'available');
      }
      const resolvedTicket = updated?.tickets.find((t) => t.id === ticket.id);
      const eval001 = evaluateDesktopFailureHandling(resolvedTicket);
      recordWorkspaceAction(user, {
        appId: 'app-it-helpdesk',
        actionKey: 'resolve:IT-001',
        artifactType: 'decision',
        summary: `Resolved ${ticket.code} locally (${eval001.diagnosticCount} diagnostics recorded).`,
        completeTaskIds: eval001.diagnosticCount >= 1 ? ['tsk-it-001'] : undefined,
        activateTaskIds: ['tsk-it-002'],
        criteriaPoints: {
          'crit-it-tech': eval001.diagnosticCount >= 2 ? 8 : 4,
          'crit-it-diag': eval001.diagnosticCount >= 2 ? 7 : 3,
          'crit-it-docs': 4,
        },
      });
    } else if (ticket.code === 'IT-003') {
      setSoftwareRequestOutcome('approved_alternative');
      recordWorkspaceAction(user, {
        appId: 'app-it-helpdesk',
        actionKey: 'resolve:IT-003',
        artifactType: 'decision',
        summary: `Closed ${ticket.code} per Software Approval Policy with documented alternative.`,
        completeTaskIds: ['tsk-it-003'],
        activateTaskIds: ['tsk-it-shift-report'],
        criteriaPoints: { 'crit-it-judg': 5, 'crit-it-docs': 4 },
      });
    }

    notify({
      title: `Ticket ${ticket.code} Resolved`,
      message: 'Resolution notes saved to ticket work history.',
      tone: 'success',
    });
  }

  function handleConfirmEscalation() {
    if (!selectedTicket) return;
    if (escalationReason.trim().length < 10) {
      pushToast({
        title: 'Escalation reason required',
        description: 'Summarize verified checks and reason for escalation.',
        tone: 'warning',
      });
      return;
    }

    const updated = updateTicketMeta(
      selectedTicket.id,
      {
        status: 'escalated',
        escalatedTo: escalationTarget,
        escalationReason: escalationReason.trim(),
        resolutionNotes: resolutionDraft.trim() || selectedTicket.resolutionNotes,
      },
      clockLabel,
      `Escalated to ${escalationTarget}: ${escalationReason.trim()}`,
      'escalation',
    );

    if (selectedTicket.code === 'IT-001') {
      const escTicket = updated?.tickets.find((t) => t.id === selectedTicket.id);
      const eval001 = evaluateDesktopFailureHandling(escTicket);
      recordWorkspaceAction(user, {
        appId: 'app-it-helpdesk',
        actionKey: 'escalate:IT-001',
        artifactType: 'decision',
        summary: `Escalated ${selectedTicket.code} to ${escalationTarget} after ${eval001.diagnosticCount} diagnostic checks.`,
        completeTaskIds: ['tsk-it-001'],
        activateTaskIds: ['tsk-it-002'],
        criteriaPoints: {
          'crit-it-tech': eval001.diagnosticCount >= 2 ? 8 : 4,
          'crit-it-diag': eval001.diagnosticCount >= 2 ? 7 : 3,
          'crit-it-docs': 4,
        },
      });
    } else if (selectedTicket.code === 'IT-003') {
      setSoftwareRequestOutcome('escalated');
      recordWorkspaceAction(user, {
        appId: 'app-it-helpdesk',
        actionKey: 'escalate:IT-003',
        artifactType: 'decision',
        summary: `Escalated unapproved software request ${selectedTicket.code} to ${escalationTarget}.`,
        completeTaskIds: ['tsk-it-003'],
        activateTaskIds: ['tsk-it-shift-report'],
        criteriaPoints: { 'crit-it-judg': 5, 'crit-it-docs': 4 },
      });
    } else if (selectedTicket.code.startsWith('IT-002')) {
      recordWorkspaceAction(user, {
        appId: 'app-it-helpdesk',
        actionKey: `escalate:${selectedTicket.code}`,
        artifactType: 'decision',
        summary: `Escalated ${selectedTicket.code} to ${escalationTarget}.`,
        sourceTaskId: 'tsk-it-002',
        criteriaPoints: { 'crit-it-diag': 4 },
      });
    }

    setEscalationModalOpen(false);
    setEscalationReason('');
    notify({
      title: `Ticket ${selectedTicket.code} Escalated`,
      message: `Handed off to ${escalationTarget}.`,
      tone: 'warning',
    });
  }

  function handleGroupAndEscalateHr() {
    if (selectedGroupTicketIds.length < 2) {
      pushToast({
        title: 'Select correlated tickets',
        description: 'Select at least 2 related tickets that share one root cause.',
        tone: 'warning',
      });
      return;
    }

    groupTicketsUnderIncident(
      selectedGroupTicketIds,
      'IT-002',
      groupPriority,
      clockLabel,
    );

    if (groupEscalateReason.trim().length >= 10) {
      escalateGroupedIncident(
        'IT-002',
        groupEscalateTeam,
        groupEscalateReason.trim(),
        clockLabel,
      );
    }

    recordWorkspaceAction(user, {
      appId: 'app-it-helpdesk',
      actionKey: 'group:IT-002',
      artifactType: 'decision',
      summary: `Grouped ${selectedGroupTicketIds.length} correlated HR tickets under master incident IT-002 (${groupPriority.toUpperCase()}) -> ${groupEscalateTeam}.`,
      completeTaskIds:
        groupEscalateReason.trim().length >= 10 ? ['tsk-it-002'] : undefined,
      activateTaskIds: ['tsk-it-003'],
      criteriaPoints: {
        'crit-it-diag': 8,
        'crit-it-time': 3,
        'crit-it-judg': 4,
      },
    });

    notify({
      title: 'Incident IT-002 Grouped',
      message: `${selectedGroupTicketIds.length} HR tickets linked and prioritized as ${groupPriority.toUpperCase()}.`,
      tone: 'success',
    });
  }

  function handleSubmitShiftReport() {
    const draft = {
      totalTicketsHandled: reportTotal,
      resolvedTickets: reportResolved,
      escalatedTickets: reportEscalated,
      openTickets: reportOpen,
      keyDiagnosticFindings: reportFindings.trim(),
      recommendations: reportRecommendations.trim(),
      remainingRisks: reportRisks.trim(),
    };

    const validation = validateItFinalShiftReport(draft, unlockedTickets);
    if (!validation.valid) {
      setReportErrors(validation.errors);
      return;
    }

    setReportErrors([]);
    submitFinalShiftReport({
      ...draft,
      submittedAt: clockLabel,
    });

    recordWorkspaceAction(user, {
      appId: 'app-it-helpdesk',
      actionKey: 'submit:shift-report',
      artifactType: 'document',
      summary: `Submitted 15:00 Final Shift Report (${draft.totalTicketsHandled} handled: ${draft.resolvedTickets} resolved, ${draft.escalatedTickets} escalated, ${draft.openTickets} open).`,
      completeTaskIds: ['tsk-it-shift-report'],
      criteriaPoints: { 'crit-it-docs': 7, 'crit-it-comms': 4 },
    });

    notify({
      title: 'Final Shift Report Submitted',
      message: 'End-of-shift summary transmitted to Ahmad.',
      tone: 'success',
    });
  }

  return (
    <div className="h-full flex flex-col overflow-hidden p-4 sm:p-5 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 shrink-0">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Nexa Help Desk — Support Queue
          </h3>
          <p className="text-xs text-slate-500 tabular-nums">
            {counts.total} visible · {counts.open} open · {counts.escalated} escalated · {counts.resolved} resolved
          </p>
        </div>

        <Tabs
          ariaLabel="Help Desk sections"
          activeId={tab}
          onChange={setTab}
          items={[
            { id: 'tickets', label: 'Ticket Inbox', count: unlockedTickets.length },
            { id: 'group', label: 'Incident Grouping' },
            { id: 'shift-report', label: 'Shift Report' },
          ]}
        />
      </div>

      {isReadOnly && (
        <Alert
          tone={activeState.status === SimulationStatus.Paused ? 'warning' : 'info'}
          title={
            activeState.status === SimulationStatus.Paused
              ? 'Simulation Paused'
              : activeState.status === SimulationStatus.Completed
                ? 'Shift Tasks Completed'
                : 'Shift Submitted — Read Only'
          }
        >
          {activeState.status === SimulationStatus.Paused
            ? 'Resume the simulation from the workspace header bar to update tickets or run checks.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Help Desk records and shift reports are locked for assessment review.'}
        </Alert>
      )}

      {tab === 'tickets' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left Inbox Column */}
          <div className="lg:col-span-5 flex flex-col gap-3 min-h-0 overflow-y-auto pr-1">
            <div className="flex flex-wrap gap-2">
              <div className="flex-1 min-w-[160px]">
                <Input
                  aria-label="Search tickets"
                  placeholder="Search ticket ID or issue..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter ticket status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | ItTicketStatus)
                }
                className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
              >
                <option value="all">All Status</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="escalated">Escalated</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            {filteredTickets.length === 0 ? (
              <EmptyState
                title="No tickets match filter"
                description="Advance the shift clock in Tasks or clear your search filter to view incoming tickets."
              />
            ) : (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
                {filteredTickets.map((ticket) => {
                  const emp = NEXA_IT_EMPLOYEES.find(
                    (e) => e.id === ticket.reporterId,
                  );
                  const active = selectedTicket?.id === ticket.id;
                  return (
                    <button
                      key={ticket.id}
                      type="button"
                      onClick={() => setSelectedTicketId(ticket.id)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                        active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {ticket.code}
                          {ticket.groupedUnderIncidentCode
                            ? ` → ${ticket.groupedUnderIncidentCode}`
                            : ''}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge tone={priorityTone(ticket.priority)}>
                            {ticket.priority}
                          </Badge>
                          <Badge tone={statusTone(ticket.status)}>
                            {ticket.status.replace('_', ' ')}
                          </Badge>
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs font-semibold text-slate-900 line-clamp-2">
                        {ticket.subject}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                        {emp?.name ?? 'Employee'} · {emp?.department} · {ticket.reportedAt}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Ticket Detail & Action Workbench */}
          <div className="lg:col-span-7 min-h-0 overflow-y-auto pr-1">
            {!selectedTicket ? (
              <EmptyState
                title="Select a ticket"
                description="Choose a ticket from the inbox to inspect details and run diagnostics."
              />
            ) : (
              <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <span className="font-bold text-slate-900">
                        {selectedTicket.code}
                      </span>
                      <span>·</span>
                      <span>Reported {selectedTicket.reportedAt}</span>
                      {selectedTicket.groupedUnderIncidentCode && (
                        <>
                          <span>·</span>
                          <span className="text-blue-700 font-semibold">
                            Incident {selectedTicket.groupedUnderIncidentCode}
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="mt-1 text-sm font-bold text-slate-900">
                      {selectedTicket.subject}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Priority for ${selectedTicket.code}`}
                      value={selectedTicket.priority}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        handlePriorityChange(
                          selectedTicket,
                          e.target.value as ItTicketPriority,
                        )
                      }
                      className="px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                    >
                      <option value="low">Priority: Low</option>
                      <option value="medium">Priority: Medium</option>
                      <option value="high">Priority: High</option>
                      <option value="urgent">Priority: Urgent</option>
                    </select>

                    <select
                      aria-label={`Status for ${selectedTicket.code}`}
                      value={selectedTicket.status}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        handleStatusChange(
                          selectedTicket,
                          e.target.value as ItTicketStatus,
                        )
                      }
                      className="px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                    >
                      <option value="open">Status: Open</option>
                      <option value="in_progress">Status: In Progress</option>
                      <option value="waiting_on_user">Waiting on User</option>
                      <option value="escalated">Escalated</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-700">
                  {selectedTicket.description}
                </p>

                {/* Employee & Linked Asset Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      <span>{reporter?.name ?? 'Employee'}</span>
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      {reporter?.role} · {reporter?.department}
                    </p>
                    <p className="mt-0.5 text-slate-500 font-mono">
                      {reporter?.email} · {reporter?.extension}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">
                      Assigned Asset
                    </p>
                    {linkedDevice ? (
                      <>
                        <p className="mt-0.5 text-slate-700 font-mono">
                          {linkedDevice.assetTag} ({linkedDevice.deviceType})
                        </p>
                        <p className="mt-0.5 text-slate-500">
                          {linkedDevice.operatingSystem} · Status:{' '}
                          <span className="font-semibold">{linkedDevice.status}</span>
                        </p>
                      </>
                    ) : (
                      <p className="mt-0.5 text-slate-500">No direct endpoint linked</p>
                    )}
                  </div>
                </div>

                {/* Diagnostic Steps */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Wrench className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                    <span>Diagnostic Steps ({selectedTicket.completedDiagnosticIds.length}/{selectedTicket.availableDiagnostics.length})</span>
                  </p>
                  <div className="space-y-2">
                    {selectedTicket.availableDiagnostics.map((diag) => {
                      const done = selectedTicket.completedDiagnosticIds.includes(
                        diag.id,
                      );
                      return (
                        <div
                          key={diag.id}
                          className="border border-slate-200 rounded-lg p-2.5 bg-slate-50/60"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-slate-800">
                              {diag.label}
                            </p>
                            {done ? (
                              <Badge tone="success">Checked</Badge>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isReadOnly}
                                onClick={() =>
                                  handleRunDiagnostic(selectedTicket, diag.id)
                                }
                              >
                                Run Check
                              </Button>
                            )}
                          </div>
                          {done && (
                            <p className="mt-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded p-2">
                              {diag.finding}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Resolution / Escalation Controls */}
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <Textarea
                    label="Resolution & Diagnostic Notes"
                    rows={3}
                    disabled={isReadOnly}
                    placeholder="Document verified root cause, actions taken, or handoff notes..."
                    value={resolutionDraft}
                    onChange={(e) => setResolutionDraft(e.target.value)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isReadOnly}
                      onClick={() => {
                        setEscalationTarget(
                          selectedTicket.code.startsWith('IT-002')
                            ? 'Tier 2 Network Engineering'
                            : selectedTicket.code === 'IT-003'
                              ? 'Security & IT Manager (Ahmad)'
                              : 'Tier 2 Hardware Engineering',
                        );
                        setEscalationModalOpen(true);
                      }}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Escalate Ticket</span>
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isReadOnly}
                      onClick={() => handleSaveResolution(selectedTicket)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mark Resolved</span>
                    </Button>
                  </div>
                </div>

                {/* Work History */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-900">
                    Ticket Work History
                  </p>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {[...selectedTicket.workHistory].reverse().map((entry) => (
                      <div
                        key={entry.id}
                        className="text-xs text-slate-600 flex items-start gap-2 bg-slate-50 rounded px-2.5 py-1.5"
                      >
                        <span className="font-mono text-[11px] text-slate-500 shrink-0 tabular-nums">
                          {entry.timestamp}
                        </span>
                        <span className="text-slate-800">{entry.note}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'group' && (
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          <div className="space-y-4 bg-white border border-slate-200 rounded-xl p-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Correlated Incident Grouping (IT-002)</span>
            </h4>
            <p className="mt-1 text-xs text-slate-600">
              Review open reports sharing a common infrastructure root cause, group them under a unified incident code, assign severity, and escalate to Network Engineering if needed.
            </p>
          </div>

          {unlockedTickets.length < 2 ? (
            <EmptyState
              title="No multi-ticket outage active yet"
              description="Multiple department reports will appear here once unlocked on the shift timeline."
            />
          ) : (
            <>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {unlockedTickets.map((t) => {
                  const checked = selectedGroupTicketIds.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className="flex items-start gap-3 p-3 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isReadOnly}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedGroupTicketIds((prev) => [...prev, t.id]);
                          } else {
                            setSelectedGroupTicketIds((prev) =>
                              prev.filter((id) => id !== t.id),
                            );
                          }
                        }}
                        className="mt-0.5"
                      />
                      <div className="text-xs">
                        <p className="font-semibold text-slate-900">
                          <span className="font-mono">{t.code}</span> — {t.subject}
                        </p>
                        <p className="text-slate-500">
                          Reported {t.reportedAt} · Current status: {t.status}
                          {t.groupedUnderIncidentCode
                            ? ` · Linked to ${t.groupedUnderIncidentCode}`
                            : ''}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="group-priority-select"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Incident Priority
                  </label>
                  <select
                    id="group-priority-select"
                    value={groupPriority}
                    disabled={isReadOnly}
                    onChange={(e) =>
                      setGroupPriority(e.target.value as ItTicketPriority)
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="high">High — Multi-user Department Impact</option>
                    <option value="urgent">Urgent — Department-Wide Service Outage</option>
                    <option value="medium">Medium</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="group-escalate-team"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Escalation Destination
                  </label>
                  <select
                    id="group-escalate-team"
                    value={groupEscalateTeam}
                    disabled={isReadOnly}
                    onChange={(e) => setGroupEscalateTeam(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="Tier 2 Network Engineering">
                      Tier 2 Network Engineering
                    </option>
                    <option value="Tier 2 Systems Administration">
                      Tier 2 Systems Administration
                    </option>
                    <option value="IT Support Manager (Ahmad)">
                      IT Support Manager (Ahmad)
                    </option>
                  </select>
                </div>
              </div>

              <Textarea
                label="Root-Cause Findings & Escalation Handoff"
                rows={2}
                disabled={isReadOnly}
                placeholder="Document affected department scope, switch/device warning observed in Network Monitor, and handoff details..."
                value={groupEscalateReason}
                onChange={(e) => setGroupEscalateReason(e.target.value)}
              />

              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isReadOnly}
                  onClick={handleGroupAndEscalateHr}
                >
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Group & Escalate Under IT-002</span>
                </Button>
              </div>
            </>
          )}
        </div>
        </div>
      )}

      {tab === 'shift-report' && (
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          <div className="space-y-4 bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>15:00 Final Shift Report for Ahmad</span>
              </h4>
              <p className="text-xs text-slate-600">
                Compile your final ticket accounting, diagnostic findings, recommendations, and remaining risks.
              </p>
            </div>
            {workspace.finalReport?.submittedAt && (
              <Badge tone="success">
                Submitted at {workspace.finalReport.submittedAt}
              </Badge>
            )}
          </div>

          {reportErrors.length > 0 && (
            <Alert tone="error" title="Please complete all report requirements">
              <ul className="list-disc pl-4 space-y-1 text-xs">
                {reportErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </Alert>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Total Handled"
              type="number"
              min={0}
              disabled={isReadOnly}
              value={String(reportTotal)}
              onChange={(e) => setReportTotal(Number(e.target.value) || 0)}
            />
            <Input
              label="Resolved"
              type="number"
              min={0}
              disabled={isReadOnly}
              value={String(reportResolved)}
              onChange={(e) => setReportResolved(Number(e.target.value) || 0)}
            />
            <Input
              label="Escalated"
              type="number"
              min={0}
              disabled={isReadOnly}
              value={String(reportEscalated)}
              onChange={(e) => setReportEscalated(Number(e.target.value) || 0)}
            />
            <Input
              label="Open"
              type="number"
              min={0}
              disabled={isReadOnly}
              value={String(reportOpen)}
              onChange={(e) => setReportOpen(Number(e.target.value) || 0)}
            />
          </div>

          <Textarea
            label="Important Diagnostic Findings"
            rows={3}
            disabled={isReadOnly}
            placeholder="Summarize root causes found across IT-001 (Accounting PC), IT-002 (HR switch NX-SW-HR-02), and IT-003 (software policy verification)..."
            value={reportFindings}
            onChange={(e) => setReportFindings(e.target.value)}
          />

          <Textarea
            label="Operational Recommendations"
            rows={2}
            disabled={isReadOnly}
            placeholder="Recommend preventive cable locks, HR switch SFP monitoring, or pre-approved software awareness..."
            value={reportRecommendations}
            onChange={(e) => setReportRecommendations(e.target.value)}
          />

          <Textarea
            label="Remaining Risks"
            rows={2}
            disabled={isReadOnly}
            placeholder="Document pending Tier 2 network remediation, open SLA dependencies, or user follow-ups..."
            value={reportRisks}
            onChange={(e) => setReportRisks(e.target.value)}
          />

          <div className="flex justify-end">
            <Button
              variant="primary"
              size="sm"
              disabled={isReadOnly}
              onClick={handleSubmitShiftReport}
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Submit Final Shift Report</span>
            </Button>
          </div>
        </div>
        </div>
      )}

      <Modal
        isOpen={escalationModalOpen}
        onClose={() => setEscalationModalOpen(false)}
        title={`Escalate ${selectedTicket?.code ?? 'Ticket'}`}
        description="Provide verified Tier 1 findings and select the destination engineering or management team."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setEscalationModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={isReadOnly}
              onClick={handleConfirmEscalation}
            >
              Confirm Escalation
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="escalation-target-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Escalation Team
            </label>
            <select
              id="escalation-target-select"
              value={escalationTarget}
              onChange={(e) => setEscalationTarget(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              <option value="Tier 2 Hardware Engineering">
                Tier 2 Hardware Engineering
              </option>
              <option value="Tier 2 Network Engineering">
                Tier 2 Network Engineering
              </option>
              <option value="Security & IT Manager (Ahmad)">
                Security & IT Manager (Ahmad)
              </option>
            </select>
          </div>
          <Textarea
            label="Escalation Summary & Verified Checks"
            rows={3}
            placeholder="Explain diagnostics already completed and why Tier 2 / Management review is required..."
            value={escalationReason}
            onChange={(e) => setEscalationReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
