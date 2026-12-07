import { create } from 'zustand';
import { z } from 'zod';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
import {
  LocalStorageAdapter,
  StorageAdapter,
  readValidatedStorage,
  writeValidatedStorage,
} from '@/src/services/storage/StorageAdapter';
import { SimulationStatus } from '@/src/types';
import { simulationRepository } from '../core/services/SimulationRepository';
import { createInitialItWorkspaceState } from './itRules';
import {
  ItDeviceStatus,
  ItFinalShiftReport,
  ItMailMessage,
  ItTicketPriority,
  ItTicketStatus,
  ItWorkspaceState,
  ItWorkspaceStateSchema,
} from './types';

const ItWorkspaceMapSchema = z.record(
  z.string(),
  ItWorkspaceStateSchema,
) as unknown as z.ZodType<Record<string, ItWorkspaceState>>;

const defaultStorage = new LocalStorageAdapter();

function loadWorkspaceMap(
  storage: StorageAdapter = defaultStorage,
): Record<string, ItWorkspaceState> {
  const parsed = readValidatedStorage(
    storage,
    STORAGE_KEYS.IT_WORKSPACE_STATES,
    ItWorkspaceMapSchema,
  );
  return parsed ? { ...(parsed as Record<string, ItWorkspaceState>) } : {};
}

function saveWorkspaceState(
  state: ItWorkspaceState,
  storage: StorageAdapter = defaultStorage,
): ItWorkspaceState {
  const map = loadWorkspaceMap(storage);
  const next = { ...map, [state.sessionId]: state };
  writeValidatedStorage(
    storage,
    STORAGE_KEYS.IT_WORKSPACE_STATES,
    ItWorkspaceMapSchema,
    next,
  );
  return state;
}

function isSessionMutable(sessionId: string): boolean {
  const session = simulationRepository.loadAllSessions()[sessionId];
  if (!session) {
    return true;
  }
  return session.status === SimulationStatus.InProgress;
}

/**
 * Zustand store managing persisted IT WORKSIM Help Desk, Device Manager,
 * Network Monitor, Knowledge Base, Mail, and Final Shift Report state per session.
 */
export interface ItWorkspaceStoreState {
  readonly workspace: ItWorkspaceState | null;
  initForSession: (sessionId: string) => ItWorkspaceState;
  acknowledgeOnboarding: (timestamp: string) => ItWorkspaceState | null;
  runTicketDiagnostic: (
    ticketId: string,
    diagnosticId: string,
    timestamp: string,
  ) => ItWorkspaceState | null;
  updateTicketMeta: (
    ticketId: string,
    updates: {
      readonly status?: ItTicketStatus;
      readonly priority?: ItTicketPriority;
      readonly diagnosticNotes?: string;
      readonly resolutionNotes?: string;
      readonly escalatedTo?: string;
      readonly escalationReason?: string;
    },
    timestamp: string,
    logNote?: string,
    logKind?: 'status' | 'escalation' | 'resolution' | 'diagnostic',
  ) => ItWorkspaceState | null;
  groupTicketsUnderIncident: (
    ticketIds: readonly string[],
    incidentCode: string,
    priority: ItTicketPriority,
    timestamp: string,
  ) => ItWorkspaceState | null;
  escalateGroupedIncident: (
    incidentCode: string,
    escalatedTo: string,
    reason: string,
    timestamp: string,
  ) => ItWorkspaceState | null;
  runDeviceDiagnostic: (
    deviceId: string,
    checkId: string,
  ) => ItWorkspaceState | null;
  updateDeviceStatus: (
    deviceId: string,
    status: ItDeviceStatus,
  ) => ItWorkspaceState | null;
  probeNetworkNode: (nodeId: string) => ItWorkspaceState | null;
  markKbArticleRead: (articleId: string) => ItWorkspaceState | null;
  markMailRead: (messageId: string) => void;
  sendMail: (params: {
    readonly recipientName: string;
    readonly recipientEmail: string;
    readonly subject: string;
    readonly body: string;
    readonly simulatedTimestamp: string;
    readonly relatedTicketCode?: string;
  }) => ItMailMessage | null;
  saveMailDraft: (params: {
    readonly recipientName: string;
    readonly recipientEmail: string;
    readonly subject: string;
    readonly body: string;
    readonly simulatedTimestamp: string;
  }) => void;
  setSoftwareRequestOutcome: (
    outcome: 'refused' | 'escalated' | 'approved_alternative',
  ) => ItWorkspaceState | null;
  submitFinalShiftReport: (
    report: ItFinalShiftReport,
  ) => ItWorkspaceState | null;
  resetWorkspace: () => void;
}

export const useItWorkspaceStore = create<ItWorkspaceStoreState>((set, get) => ({
  workspace: null,

  initForSession: (sessionId) => {
    const existing = loadWorkspaceMap()[sessionId];
    if (existing) {
      set({ workspace: existing });
      return existing;
    }
    const created = saveWorkspaceState(createInitialItWorkspaceState(sessionId));
    set({ workspace: created });
    return created;
  },

  acknowledgeOnboarding: () => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;
    const updated = saveWorkspaceState({
      ...current,
      onboardingAcknowledged: true,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  runTicketDiagnostic: (ticketId, diagnosticId, timestamp) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;

    const nextTickets = current.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const diag = t.availableDiagnostics.find((d) => d.id === diagnosticId);
      if (!diag) return t;
      const alreadyDone = t.completedDiagnosticIds.includes(diagnosticId);
      const nextStatus: ItTicketStatus =
        t.status === 'open' ? 'in_progress' : t.status;
      return {
        ...t,
        status: nextStatus,
        completedDiagnosticIds: alreadyDone
          ? t.completedDiagnosticIds
          : [...t.completedDiagnosticIds, diagnosticId],
        workHistory: alreadyDone
          ? t.workHistory
          : [
              ...t.workHistory,
              {
                id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                timestamp,
                author: 'Junior IT Technician',
                note: `${diag.label} — Finding: ${diag.finding}`,
                kind: 'diagnostic' as const,
              },
            ],
      };
    });

    const updated = saveWorkspaceState({
      ...current,
      tickets: nextTickets,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  updateTicketMeta: (
    ticketId,
    updates,
    timestamp,
    logNote,
    logKind = 'status',
  ) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;

    const nextTickets = current.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      return {
        ...t,
        ...updates,
        workHistory: logNote
          ? [
              ...t.workHistory,
              {
                id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                timestamp,
                author: 'Junior IT Technician',
                note: logNote,
                kind: logKind,
              },
            ]
          : t.workHistory,
      };
    });

    const updated = saveWorkspaceState({
      ...current,
      tickets: nextTickets,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  groupTicketsUnderIncident: (ticketIds, incidentCode, priority, timestamp) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;
    const targetSet = new Set(ticketIds);

    const nextTickets = current.tickets.map((t) => {
      if (!targetSet.has(t.id)) return t;
      return {
        ...t,
        groupedUnderIncidentCode: incidentCode,
        priority,
        status: t.status === 'open' ? ('in_progress' as const) : t.status,
        workHistory: [
          ...t.workHistory,
          {
            id: `wh-grp-${t.id}-${Date.now()}`,
            timestamp,
            author: 'Junior IT Technician',
            note: `Grouped under master incident ${incidentCode} with priority ${priority.toUpperCase()}.`,
            kind: 'grouping' as const,
          },
        ],
      };
    });

    const updated = saveWorkspaceState({
      ...current,
      tickets: nextTickets,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  escalateGroupedIncident: (incidentCode, escalatedTo, reason, timestamp) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;

    const nextTickets = current.tickets.map((t) => {
      if (t.groupedUnderIncidentCode !== incidentCode) return t;
      return {
        ...t,
        status: 'escalated' as const,
        escalatedTo,
        escalationReason: reason,
        workHistory: [
          ...t.workHistory,
          {
            id: `wh-esc-${t.id}-${Date.now()}`,
            timestamp,
            author: 'Junior IT Technician',
            note: `Incident ${incidentCode} escalated to ${escalatedTo}: ${reason}`,
            kind: 'escalation' as const,
          },
        ],
      };
    });

    const updated = saveWorkspaceState({
      ...current,
      tickets: nextTickets,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  runDeviceDiagnostic: (deviceId, checkId) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;

    const nextDevices = current.devices.map((d) => {
      if (d.id !== deviceId) return d;
      if (d.runDiagnosticIds.includes(checkId)) return d;
      return {
        ...d,
        runDiagnosticIds: [...d.runDiagnosticIds, checkId],
      };
    });

    const updated = saveWorkspaceState({
      ...current,
      devices: nextDevices,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  updateDeviceStatus: (deviceId, status) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;
    const nextDevices = current.devices.map((d) =>
      d.id === deviceId ? { ...d, status } : d,
    );
    const updated = saveWorkspaceState({
      ...current,
      devices: nextDevices,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  probeNetworkNode: (nodeId) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;
    if (current.probedNetworkNodeIds.includes(nodeId)) return current;
    const updated = saveWorkspaceState({
      ...current,
      probedNetworkNodeIds: [...current.probedNetworkNodeIds, nodeId],
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  markKbArticleRead: (articleId) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;
    if (current.readKbArticleIds.includes(articleId)) return current;
    const updated = saveWorkspaceState({
      ...current,
      readKbArticleIds: [...current.readKbArticleIds, articleId],
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  markMailRead: (messageId) => {
    const current = get().workspace;
    if (!current) return;
    const target = current.messages.find((m) => m.id === messageId);
    if (!target || target.read) return;
    const updated = saveWorkspaceState({
      ...current,
      messages: current.messages.map((m) =>
        m.id === messageId ? { ...m, read: true } : m,
      ),
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
  },

  sendMail: (params) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;
    const sent: ItMailMessage = {
      id: `mail-sent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      folder: 'sent',
      senderName: 'Junior IT Support Technician',
      senderEmail: 'support.tier1@nexatech.demo',
      recipientName: params.recipientName,
      recipientEmail: params.recipientEmail,
      subject: params.subject,
      body: params.body,
      simulatedTimestamp: params.simulatedTimestamp,
      unlockAtMinutes: 0,
      relatedTicketCode: params.relatedTicketCode,
      read: true,
    };
    const updated = saveWorkspaceState({
      ...current,
      messages: [sent, ...current.messages],
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return sent;
  },

  saveMailDraft: (params) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return;
    const draft: ItMailMessage = {
      id: `mail-draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      folder: 'drafts',
      senderName: 'Junior IT Support Technician',
      senderEmail: 'support.tier1@nexatech.demo',
      recipientName: params.recipientName,
      recipientEmail: params.recipientEmail,
      subject: params.subject,
      body: params.body,
      simulatedTimestamp: params.simulatedTimestamp,
      unlockAtMinutes: 0,
      read: true,
    };
    const updated = saveWorkspaceState({
      ...current,
      messages: [draft, ...current.messages],
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
  },

  setSoftwareRequestOutcome: (outcome) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;
    const updated = saveWorkspaceState({
      ...current,
      softwareRequestOutcome: outcome,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  submitFinalShiftReport: (report) => {
    const current = get().workspace;
    if (!current || !isSessionMutable(current.sessionId)) return null;
    const updated = saveWorkspaceState({
      ...current,
      finalReport: report,
      updatedAt: new Date().toISOString(),
    });
    set({ workspace: updated });
    return updated;
  },

  resetWorkspace: () => {
    set({ workspace: null });
  },
}));
