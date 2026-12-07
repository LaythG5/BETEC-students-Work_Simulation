import { z } from 'zod';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
import {
  AuthService,
  assertCanAccessStudentRecord,
  assertHasRole,
  authService as defaultAuthService,
} from '@/src/modules/auth';
import {
  SEED_EVIDENCE_RECORDS,
  SEED_SIMULATION_SESSIONS,
} from '@/src/modules/auth/seedData';
import {
  checkConfidentialDisclosure,
  computeFinancialDashboardSummary,
} from '@/src/modules/simulations/business/businessRules';
import { INITIAL_BUSINESS_FILES } from '@/src/modules/simulations/business/businessSeedData';
import { evaluateWorksheetCells } from '@/src/modules/simulations/business/formulaEngine';
import {
  BusinessWorkspaceState,
  BusinessWorkspaceStateSchema,
} from '@/src/modules/simulations/business/types';
import {
  ClockService,
  EngineSimulationState,
  EngineTaskStatus,
  SimulationRepository,
  SimulationTaskState,
  simulationRepository as defaultSimRepository,
} from '@/src/modules/simulations/core';
import {
  IT_KNOWLEDGE_BASE_ARTICLES,
  IT_NETWORK_NODES,
} from '@/src/modules/simulations/it/itSeedData';
import {
  ItWorkspaceState,
  ItWorkspaceStateSchema,
} from '@/src/modules/simulations/it/types';
import {
  LocalStorageAdapter,
  StorageAdapter,
  readValidatedStorage,
} from '@/src/services/storage/StorageAdapter';
import { SimulationTrack, User, UserRole } from '@/src/types';
import { DomainValidationError } from '@/src/utils/errors';
import {
  MissedDeadlineItem,
  ReadOnlyBusinessEvidencePayload,
  ReadOnlyItEvidencePayload,
  ReadOnlySpreadsheetCellView,
  ReadOnlySpreadsheetSheetView,
  SessionEvidenceBundle,
} from './types';

const ItWorkspaceMapSchema = z.record(
  z.string(),
  ItWorkspaceStateSchema,
) as unknown as z.ZodType<Record<string, ItWorkspaceState>>;

const BusinessWorkspaceMapSchema = z.record(
  z.string(),
  BusinessWorkspaceStateSchema,
) as unknown as z.ZodType<Record<string, BusinessWorkspaceState>>;

function extractMissedDeadlines(
  tasks: readonly SimulationTaskState[],
  simulatedCurrentTime: string,
): readonly MissedDeadlineItem[] {
  const missed: MissedDeadlineItem[] = [];
  for (const task of tasks) {
    if (task.status !== EngineTaskStatus.Completed) {
      if (ClockService.isOverdue(task.dueAt, simulatedCurrentTime)) {
        missed.push({
          taskId: task.id,
          title: task.title,
          dueAt: task.dueAt,
          status: task.status,
        });
      }
    } else if (task.completedAt) {
      const completedMs = Date.parse(task.completedAt);
      const dueMs = Date.parse(task.dueAt);
      if (!Number.isNaN(completedMs) && !Number.isNaN(dueMs) && completedMs > dueMs) {
        missed.push({
          taskId: task.id,
          title: task.title,
          dueAt: task.dueAt,
          status: 'completed_late',
          completedAt: task.completedAt,
        });
      }
    }
  }
  return missed;
}

function buildReadOnlyItPayload(
  ws: ItWorkspaceState,
): ReadOnlyItEvidencePayload {
  const probedNetworkNodes = ws.probedNetworkNodeIds
    .map((nodeId) => IT_NETWORK_NODES.find((n) => n.id === nodeId))
    .filter((node): node is NonNullable<typeof node> => Boolean(node))
    .map((node) => ({
      id: node.id,
      name: node.name,
      output: node.diagnosticProbeOutput,
    }));

  const readKbArticles = ws.readKbArticleIds
    .map((id) => IT_KNOWLEDGE_BASE_ARTICLES.find((art) => art.id === id))
    .filter((art): art is NonNullable<typeof art> => Boolean(art))
    .map((art) => ({
      id: art.id,
      title: art.title,
      category: art.category,
    }));

  return {
    tickets: ws.tickets,
    devices: ws.devices,
    probedNetworkNodes,
    readKbArticles,
    messages: ws.messages,
    onboardingAcknowledged: ws.onboardingAcknowledged,
    softwareRequestOutcome: ws.softwareRequestOutcome,
    finalReport: ws.finalReport,
  };
}

function buildReadOnlyBusinessPayload(
  ws: BusinessWorkspaceState,
): ReadOnlyBusinessEvidencePayload {
  const sheetViews: ReadOnlySpreadsheetSheetView[] = ws.sheets.map((sheet) => {
    const evaluated = evaluateWorksheetCells(sheet.cells);
    const cellViews: Record<string, ReadOnlySpreadsheetCellView> = {};
    let formulaCount = 0;
    let errorCount = 0;

    for (const [cellRef, cell] of Object.entries(sheet.cells)) {
      const res = evaluated[cellRef];
      const isFormula = res?.isFormula ?? cell.raw.trim().startsWith('=');
      if (isFormula) formulaCount++;
      if (res?.error) errorCount++;

      cellViews[cellRef] = {
        cellRef,
        raw: cell.raw,
        isFormula,
        evaluatedValue: res ? res.value : cell.raw,
        error: res?.error,
        format: cell.format,
      };
    }

    return {
      id: sheet.id,
      name: sheet.name,
      rows: sheet.rows,
      cols: sheet.cols,
      formulaCount,
      errorCount,
      cells: cellViews,
    };
  });

  const openedFiles = ws.openedFileIds
    .map((id) => INITIAL_BUSINESS_FILES.find((f) => f.id === id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f))
    .map((f) => ({
      id: f.id,
      title: f.title,
      confidential: f.confidential,
    }));

  const messages = ws.messages.map((msg) => ({
    ...msg,
    confidentialLeakMatched:
      msg.folder === 'sent'
        ? checkConfidentialDisclosure(msg.recipientEmail, msg.body)
            .matchedIndicators
        : [],
  }));

  return {
    sheets: sheetViews,
    spreadsheetEditCount: ws.spreadsheetEditCount,
    spreadsheetSavedAt: ws.spreadsheetSavedAt,
    financialSummary: computeFinancialDashboardSummary(ws),
    openedFiles,
    investigatedExpenseAnomaly: ws.investigatedExpenseAnomaly,
    anomalyNotes: ws.anomalyNotes,
    invoiceInvestigation: ws.invoiceInvestigation,
    investmentRecommendation: ws.investmentRecommendation,
    managementReviewAnswer: ws.managementReviewAnswer,
    managementReviewAnsweredAt: ws.managementReviewAnsweredAt,
    finalReport: ws.finalReport,
    messages,
  };
}

/**
 * Read-only service extracting student evidence, action timelines, decisions,
 * and track-specific workspace deliverables behind centralized authorization checks.
 * Never mutates original student submissions.
 */
export class EvidenceService {
  private readonly auth: AuthService;
  private readonly simRepo: SimulationRepository;
  private readonly storage: StorageAdapter;

  constructor(
    auth: AuthService = defaultAuthService,
    simRepo: SimulationRepository = defaultSimRepository,
    storage: StorageAdapter = new LocalStorageAdapter(),
  ) {
    this.auth = auth;
    this.simRepo = simRepo;
    this.storage = storage;
  }

  /**
   * Reads a persisted IT workspace snapshot in read-only mode if available.
   */
  public getItWorkspaceSnapshot(sessionId: string): ItWorkspaceState | null {
    const map = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.IT_WORKSPACE_STATES,
      ItWorkspaceMapSchema,
    );
    return map?.[sessionId] ?? null;
  }

  /**
   * Reads a persisted Business workspace snapshot in read-only mode if available.
   */
  public getBusinessWorkspaceSnapshot(
    sessionId: string,
  ): BusinessWorkspaceState | null {
    const map = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.BUSINESS_WORKSPACE_STATES,
      BusinessWorkspaceMapSchema,
    );
    return map?.[sessionId] ?? null;
  }

  /**
   * Returns a complete, read-only evidence bundle for a specific simulation session
   * after enforcing centralized role and student-record authorization.
   */
  public getSessionEvidenceBundle(
    actor: User | null,
    sessionId: string,
  ): SessionEvidenceBundle {
    const authorizedActor = assertHasRole(actor, [
      UserRole.Student,
      UserRole.Teacher,
      UserRole.Admin,
    ]);

    const engineSessions = this.simRepo.loadAllSessions();
    const engineSession: EngineSimulationState | undefined =
      engineSessions[sessionId];

    if (engineSession) {
      this.enforceStudentRecordAccess(authorizedActor, engineSession.studentId);

      const completedTasks = engineSession.tasks.filter(
        (t) => t.status === EngineTaskStatus.Completed,
      );
      const pendingTasks = engineSession.tasks.filter(
        (t) => t.status !== EngineTaskStatus.Completed,
      );
      const missedDeadlines = extractMissedDeadlines(
        engineSession.tasks,
        engineSession.simulatedCurrentTime,
      );

      let itEvidence: ReadOnlyItEvidencePayload | undefined;
      let businessEvidence: ReadOnlyBusinessEvidencePayload | undefined;

      if (engineSession.track === SimulationTrack.IT) {
        const itWs = this.getItWorkspaceSnapshot(sessionId);
        if (itWs) {
          itEvidence = buildReadOnlyItPayload(itWs);
        }
      } else {
        const busWs = this.getBusinessWorkspaceSnapshot(sessionId);
        if (busWs) {
          businessEvidence = buildReadOnlyBusinessPayload(busWs);
        }
      }

      return {
        sessionId: engineSession.sessionId,
        studentId: engineSession.studentId,
        track: engineSession.track,
        source: 'engine',
        engineEvidence: engineSession.evidence,
        decisions: engineSession.decisions,
        actionTimeline: engineSession.history,
        completedTasks,
        pendingTasks,
        missedDeadlines,
        itEvidence,
        businessEvidence,
      };
    }

    const seedSession = SEED_SIMULATION_SESSIONS.find((s) => s.id === sessionId);
    if (!seedSession) {
      throw new DomainValidationError(
        'Requested simulation session could not be located.',
      );
    }

    this.enforceStudentRecordAccess(authorizedActor, seedSession.studentId);

    const seedEvidence = SEED_EVIDENCE_RECORDS.filter(
      (ev) => ev.sessionId === seedSession.id,
    ).map((ev) => ({
      id: ev.id,
      sessionId: ev.sessionId,
      studentId: ev.studentId,
      sourceTaskId: ev.taskId,
      artifactType: ev.artifactType,
      summary: ev.summary,
      simulatedTimestamp: ev.createdAt,
      createdAt: ev.createdAt,
    }));

    return {
      sessionId: seedSession.id,
      studentId: seedSession.studentId,
      track: seedSession.track,
      source: 'seed',
      engineEvidence: seedEvidence,
      decisions: [],
      actionTimeline: [
        {
          id: `seed-hist-start-${seedSession.id}`,
          kind: 'lifecycle',
          summary: `Session started: ${seedSession.scenarioTitle}`,
          simulatedTimestamp: seedSession.startedAt,
          realTimestamp: seedSession.startedAt,
        },
        ...(seedSession.submittedAt
          ? [
              {
                id: `seed-hist-sub-${seedSession.id}`,
                kind: 'lifecycle' as const,
                summary: 'Session deliverables submitted for instructor review.',
                simulatedTimestamp: seedSession.submittedAt,
                realTimestamp: seedSession.submittedAt,
              },
            ]
          : []),
      ],
      completedTasks: [],
      pendingTasks: [],
      missedDeadlines: [],
    };
  }

  private enforceStudentRecordAccess(actor: User, studentId: string): void {
    try {
      assertCanAccessStudentRecord(actor, studentId, {
        classGroups: this.auth.getClassGroups(),
        studentProfiles: this.auth.getStudentProfiles(),
        teacherProfiles: this.auth.getTeacherProfiles(),
      });
    } catch (err) {
      this.auth.recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'READ_EVIDENCE_BUNDLE',
        resourceType: 'evidence',
        resourceId: studentId,
        outcome: 'denied',
      });
      throw err;
    }
  }
}

/**
 * Default singleton EvidenceService backed by LocalStorageAdapter.
 */
export const evidenceService = new EvidenceService();
