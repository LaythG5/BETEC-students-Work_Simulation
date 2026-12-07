import {
  RecordedStudentDecision,
  SimulationEvidenceRecord,
  SimulationHistoryEntry,
  SimulationTaskState,
} from '@/src/modules/simulations/core/types';
import {
  BusinessFinalReportRecord,
  BusinessMailMessage,
  InvestmentRecommendationRecord,
  InvoiceInvestigationRecord,
  SpreadsheetNumberFormat,
} from '@/src/modules/simulations/business/types';
import {
  ItDeviceRecord,
  ItFinalShiftReport,
  ItMailMessage,
  ItTicket,
} from '@/src/modules/simulations/it/types';
import { SimulationTrack } from '@/src/types';

/**
 * Computed missed deadline record derived from task due timestamps and completion/current clock state.
 */
export interface MissedDeadlineItem {
  readonly taskId: string;
  readonly title: string;
  readonly dueAt: string;
  readonly status: string;
  readonly completedAt?: string;
}

/**
 * Read-only evaluated spreadsheet cell showing both raw formula/input and computed display output.
 */
export interface ReadOnlySpreadsheetCellView {
  readonly cellRef: string;
  readonly raw: string;
  readonly isFormula: boolean;
  readonly evaluatedValue: number | string;
  readonly error?: string;
  readonly format?: SpreadsheetNumberFormat;
}

/**
 * Read-only worksheet view inspected by teachers during Business WORKSIM review.
 */
export interface ReadOnlySpreadsheetSheetView {
  readonly id: string;
  readonly name: string;
  readonly rows: number;
  readonly cols: number;
  readonly formulaCount: number;
  readonly errorCount: number;
  readonly cells: Readonly<Record<string, ReadOnlySpreadsheetCellView>>;
}

/**
 * Read-only IT WORKSIM artifact bundle extracted strictly from persisted workspace records.
 */
export interface ReadOnlyItEvidencePayload {
  readonly tickets: readonly ItTicket[];
  readonly devices: readonly ItDeviceRecord[];
  readonly probedNetworkNodes: readonly {
    readonly id: string;
    readonly name: string;
    readonly output: string;
  }[];
  readonly readKbArticles: readonly {
    readonly id: string;
    readonly title: string;
    readonly category: string;
  }[];
  readonly messages: readonly ItMailMessage[];
  readonly onboardingAcknowledged: boolean;
  readonly softwareRequestOutcome?: 'refused' | 'escalated' | 'approved_alternative';
  readonly finalReport?: ItFinalShiftReport;
}

/**
 * Read-only Business WORKSIM artifact bundle extracted strictly from persisted workspace records.
 */
export interface ReadOnlyBusinessEvidencePayload {
  readonly sheets: readonly ReadOnlySpreadsheetSheetView[];
  readonly spreadsheetEditCount: number;
  readonly spreadsheetSavedAt?: string;
  readonly financialSummary: {
    readonly revenueJod: number;
    readonly expensesJod: number;
    readonly netProfitJod: number;
    readonly profitMarginPercent: number;
    readonly unusualExpenseJod: number;
  };
  readonly openedFiles: readonly {
    readonly id: string;
    readonly title: string;
    readonly confidential: boolean;
  }[];
  readonly investigatedExpenseAnomaly: boolean;
  readonly anomalyNotes?: string;
  readonly invoiceInvestigation?: InvoiceInvestigationRecord;
  readonly investmentRecommendation?: InvestmentRecommendationRecord;
  readonly managementReviewAnswer?: string;
  readonly managementReviewAnsweredAt?: string;
  readonly finalReport?: BusinessFinalReportRecord;
  readonly messages: readonly (BusinessMailMessage & {
    readonly confidentialLeakMatched: readonly string[];
  })[];
}

/**
 * Complete read-only evidence inspection bundle for a simulation session.
 */
export interface SessionEvidenceBundle {
  readonly sessionId: string;
  readonly studentId: string;
  readonly track: SimulationTrack;
  readonly source: 'engine' | 'seed';
  readonly engineEvidence: readonly SimulationEvidenceRecord[];
  readonly decisions: readonly RecordedStudentDecision[];
  readonly actionTimeline: readonly SimulationHistoryEntry[];
  readonly completedTasks: readonly SimulationTaskState[];
  readonly pendingTasks: readonly SimulationTaskState[];
  readonly missedDeadlines: readonly MissedDeadlineItem[];
  readonly itEvidence?: ReadOnlyItEvidencePayload;
  readonly businessEvidence?: ReadOnlyBusinessEvidencePayload;
}
