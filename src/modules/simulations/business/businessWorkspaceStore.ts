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
import { createInitialBusinessWorkspaceState } from './businessRules';
import {
  BusinessFinalReportRecord,
  BusinessMailAttachment,
  BusinessMailMessage,
  BusinessWorkspaceState,
  BusinessWorkspaceStateSchema,
  InvestmentRecommendationRecord,
  InvoiceInvestigationRecord,
  SpreadsheetNumberFormat,
} from './types';

const BusinessWorkspaceMapSchema = z.record(
  z.string(),
  BusinessWorkspaceStateSchema,
) as unknown as z.ZodType<Record<string, BusinessWorkspaceState>>;

const defaultStorage = new LocalStorageAdapter();

function loadWorkspaceMap(
  storage: StorageAdapter = defaultStorage,
): Record<string, BusinessWorkspaceState> {
  const parsed = readValidatedStorage(
    storage,
    STORAGE_KEYS.BUSINESS_WORKSPACE_STATES,
    BusinessWorkspaceMapSchema,
  );
  return parsed ? { ...(parsed as Record<string, BusinessWorkspaceState>) } : {};
}

function saveWorkspaceState(
  state: BusinessWorkspaceState,
  storage: StorageAdapter = defaultStorage,
): BusinessWorkspaceState {
  const map = loadWorkspaceMap(storage);
  const next = { ...map, [state.sessionId]: state };
  writeValidatedStorage(
    storage,
    STORAGE_KEYS.BUSINESS_WORKSPACE_STATES,
    BusinessWorkspaceMapSchema,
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
 * Zustand store persisting Business WORKSIM spreadsheet grids, file audits,
 * invoice reconciliation, investment analysis, mail threads, and final deliverables.
 */
export interface BusinessWorkspaceStoreState {
  readonly workspace: BusinessWorkspaceState | null;
  initForSession: (sessionId: string) => BusinessWorkspaceState;
  setActiveSheet: (sheetId: string) => void;
  updateSpreadsheetCell: (
    sheetId: string,
    cellRef: string,
    raw: string,
    format?: SpreadsheetNumberFormat,
  ) => BusinessWorkspaceState | null;
  setCellFormat: (
    sheetId: string,
    cellRef: string,
    format: SpreadsheetNumberFormat,
  ) => BusinessWorkspaceState | null;
  markSpreadsheetSaved: (timestamp: string) => BusinessWorkspaceState | null;
  markFileOpened: (fileId: string) => BusinessWorkspaceState | null;
  recordExpenseAnomalyInvestigation: (
    notes: string,
  ) => BusinessWorkspaceState | null;
  recordInvoiceInvestigation: (
    record: InvoiceInvestigationRecord,
  ) => BusinessWorkspaceState | null;
  submitInvestmentRecommendation: (
    record: InvestmentRecommendationRecord,
  ) => BusinessWorkspaceState | null;
  submitFinalReport: (
    report: BusinessFinalReportRecord,
  ) => BusinessWorkspaceState | null;
  submitManagementReview: (
    answer: string,
    timestamp: string,
  ) => BusinessWorkspaceState | null;
  markMailRead: (messageId: string) => void;
  sendMail: (params: {
    readonly recipientName: string;
    readonly recipientEmail: string;
    readonly subject: string;
    readonly body: string;
    readonly simulatedTimestamp: string;
    readonly attachments?: readonly BusinessMailAttachment[];
  }) => BusinessMailMessage | null;
  saveMailDraft: (params: {
    readonly recipientName: string;
    readonly recipientEmail: string;
    readonly subject: string;
    readonly body: string;
    readonly simulatedTimestamp: string;
  }) => void;
  resetWorkspace: () => void;
}

export const useBusinessWorkspaceStore = create<BusinessWorkspaceStoreState>(
  (set, get) => ({
    workspace: null,

    initForSession: (sessionId) => {
      const existing = loadWorkspaceMap()[sessionId];
      if (existing) {
        set({ workspace: existing });
        return existing;
      }
      const created = saveWorkspaceState(
        createInitialBusinessWorkspaceState(sessionId),
      );
      set({ workspace: created });
      return created;
    },

    setActiveSheet: (sheetId) => {
      const current = get().workspace;
      if (!current) return;
      const updated = saveWorkspaceState({
        ...current,
        activeSheetId: sheetId,
        updatedAt: new Date().toISOString(),
      });
      set({ workspace: updated });
    },

    updateSpreadsheetCell: (sheetId, cellRef, raw, format) => {
      const current = get().workspace;
      if (!current || !isSessionMutable(current.sessionId)) return null;
      const key = cellRef.toUpperCase();

      const nextSheets = current.sheets.map((sheet) => {
        if (sheet.id !== sheetId) return sheet;
        const prevCell = sheet.cells[key];
        return {
          ...sheet,
          cells: {
            ...sheet.cells,
            [key]: {
              raw,
              format: format ?? prevCell?.format,
            },
          },
        };
      });

      const updated = saveWorkspaceState({
        ...current,
        sheets: nextSheets,
        spreadsheetEditCount: current.spreadsheetEditCount + 1,
        updatedAt: new Date().toISOString(),
      });
      set({ workspace: updated });
      return updated;
    },

    setCellFormat: (sheetId, cellRef, format) => {
      const current = get().workspace;
      if (!current || !isSessionMutable(current.sessionId)) return null;
      const key = cellRef.toUpperCase();

      const nextSheets = current.sheets.map((sheet) => {
        if (sheet.id !== sheetId) return sheet;
        const prevCell = sheet.cells[key] ?? { raw: '' };
        return {
          ...sheet,
          cells: {
            ...sheet.cells,
            [key]: { ...prevCell, format },
          },
        };
      });

      const updated = saveWorkspaceState({
        ...current,
        sheets: nextSheets,
        updatedAt: new Date().toISOString(),
      });
      set({ workspace: updated });
      return updated;
    },

    markSpreadsheetSaved: (timestamp) => {
      const current = get().workspace;
      if (!current || !isSessionMutable(current.sessionId)) return null;
      const updated = saveWorkspaceState({
        ...current,
        spreadsheetSavedAt: timestamp,
        updatedAt: new Date().toISOString(),
      });
      set({ workspace: updated });
      return updated;
    },

    markFileOpened: (fileId) => {
      const current = get().workspace;
      if (!current || !isSessionMutable(current.sessionId)) return null;
      if (current.openedFileIds.includes(fileId)) return current;
      const updated = saveWorkspaceState({
        ...current,
        openedFileIds: [...current.openedFileIds, fileId],
        updatedAt: new Date().toISOString(),
      });
      set({ workspace: updated });
      return updated;
    },

    recordExpenseAnomalyInvestigation: (notes) => {
      const current = get().workspace;
      if (!current || !isSessionMutable(current.sessionId)) return null;
      const updated = saveWorkspaceState({
        ...current,
        investigatedExpenseAnomaly: true,
        anomalyNotes: notes,
        updatedAt: new Date().toISOString(),
      });
      set({ workspace: updated });
      return updated;
    },

    recordInvoiceInvestigation: (record) => {
      const current = get().workspace;
      if (!current || !isSessionMutable(current.sessionId)) return null;
      const updated = saveWorkspaceState({
        ...current,
        invoiceInvestigation: record,
        updatedAt: new Date().toISOString(),
      });
      set({ workspace: updated });
      return updated;
    },

    submitInvestmentRecommendation: (record) => {
      const current = get().workspace;
      if (!current || !isSessionMutable(current.sessionId)) return null;
      const updated = saveWorkspaceState({
        ...current,
        investmentRecommendation: record,
        updatedAt: new Date().toISOString(),
      });
      set({ workspace: updated });
      return updated;
    },

    submitFinalReport: (report) => {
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

    submitManagementReview: (answer, timestamp) => {
      const current = get().workspace;
      if (!current || !isSessionMutable(current.sessionId)) return null;
      const updated = saveWorkspaceState({
        ...current,
        managementReviewAnswer: answer,
        managementReviewAnsweredAt: timestamp,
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
      const sent: BusinessMailMessage = {
        id: `bmail-sent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        folder: 'sent',
        senderName: 'Junior Business Operations Associate',
        senderEmail: 'ops.associate@nexabiz.demo',
        recipientName: params.recipientName,
        recipientEmail: params.recipientEmail,
        subject: params.subject,
        body: params.body,
        simulatedTimestamp: params.simulatedTimestamp,
        unlockAtMinutes: 0,
        attachments: params.attachments,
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
      const draft: BusinessMailMessage = {
        id: `bmail-draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        folder: 'drafts',
        senderName: 'Junior Business Operations Associate',
        senderEmail: 'ops.associate@nexabiz.demo',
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

    resetWorkspace: () => {
      set({ workspace: null });
    },
  }),
);
