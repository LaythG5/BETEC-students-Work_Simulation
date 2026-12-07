import { z } from 'zod';

/**
 * Display number formatting modes supported by the Business Spreadsheet app.
 */
export type SpreadsheetNumberFormat = 'text' | 'number' | 'currency' | 'percent';

/**
 * Single editable cell inside a spreadsheet worksheet.
 */
export interface SpreadsheetCell {
  readonly raw: string;
  readonly format?: SpreadsheetNumberFormat;
}

/**
 * Worksheet tab containing cell map, dimensions, and chart metadata.
 */
export interface SpreadsheetSheet {
  readonly id: string;
  readonly name: string;
  readonly rows: number;
  readonly cols: number;
  readonly cells: Readonly<Record<string, SpreadsheetCell>>;
}

/**
 * Business document category inside the Files application.
 */
export interface BusinessFileDocument {
  readonly id: string;
  readonly title: string;
  readonly category:
    | 'Financial Reports'
    | 'Billing & Procurement'
    | 'Investment Proposals';
  readonly periodOrRef: string;
  readonly confidential: boolean;
  readonly summary: string;
  readonly lineItems: readonly {
    readonly label: string;
    readonly value: string;
    readonly note?: string;
  }[];
  readonly footnotes?: string;
}

/**
 * Email attachment reference linking a Business Mail thread to a File document.
 */
export interface BusinessMailAttachment {
  readonly fileId: string;
  readonly fileName: string;
}

/**
 * Simulated internal/client email inside Business Mail.
 */
export interface BusinessMailMessage {
  readonly id: string;
  readonly folder: 'inbox' | 'sent' | 'drafts';
  readonly senderName: string;
  readonly senderEmail: string;
  readonly recipientName: string;
  readonly recipientEmail: string;
  readonly subject: string;
  readonly body: string;
  readonly simulatedTimestamp: string;
  readonly unlockAtMinutes: number;
  readonly attachments?: readonly BusinessMailAttachment[];
  readonly read: boolean;
}

/**
 * Fictional Business Directory contact.
 */
export interface BusinessContact {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly email: string;
  readonly isExternalClient?: boolean;
}

/**
 * Invoice discrepancy investigation deliverable recorded for BUS-002.
 */
export interface InvoiceInvestigationRecord {
  readonly poUnits: number;
  readonly invoicedUnits: number;
  readonly dispatchedUnits: number;
  readonly discrepancyAmountJod: number;
  readonly summary: string;
  readonly verifiedBeforePromising: boolean;
  readonly avoidedInternalLeak: boolean;
  readonly recordedAt: string;
}

/**
 * Investment comparison recommendation deliverable recorded for BUS-003.
 */
export interface InvestmentRecommendationRecord {
  readonly selectedProposal: 'A' | 'B';
  readonly proposalAPaybackYears: number;
  readonly proposalBPaybackYears: number;
  readonly expectedReturnComparison: string;
  readonly riskAndCashFlowAnalysis: string;
  readonly downsideAndStrategyReasoning: string;
  readonly submittedAt: string;
}

/**
 * Combined Final Business Report deliverable recorded for BUS-004 (14:30).
 */
export interface BusinessFinalReportRecord {
  readonly financialAnalysisSummary: string;
  readonly invoiceInvestigationSummary: string;
  readonly investmentComparisonSummary: string;
  readonly spreadsheetKeyFigures: string;
  readonly recommendations: string;
  readonly includesChartSnapshot: boolean;
  readonly submittedAt: string;
}

/**
 * Complete persisted workspace state for a Business WORKSIM session.
 */
export interface BusinessWorkspaceState {
  readonly sessionId: string;
  readonly sheets: readonly SpreadsheetSheet[];
  readonly activeSheetId: string;
  readonly spreadsheetEditCount: number;
  readonly spreadsheetSavedAt?: string;
  readonly openedFileIds: readonly string[];
  readonly investigatedExpenseAnomaly: boolean;
  readonly anomalyNotes?: string;
  readonly invoiceInvestigation?: InvoiceInvestigationRecord;
  readonly investmentRecommendation?: InvestmentRecommendationRecord;
  readonly finalReport?: BusinessFinalReportRecord;
  readonly managementReviewAnswer?: string;
  readonly managementReviewAnsweredAt?: string;
  readonly messages: readonly BusinessMailMessage[];
  readonly updatedAt: string;
}

/**
 * Zod validation schema for persisted BusinessWorkspaceState.
 */
export const BusinessWorkspaceStateSchema = z.object({
  sessionId: z.string().min(1),
  sheets: z.array(z.any()),
  activeSheetId: z.string().min(1),
  spreadsheetEditCount: z.number().min(0),
  spreadsheetSavedAt: z.string().optional(),
  openedFileIds: z.array(z.string()),
  investigatedExpenseAnomaly: z.boolean(),
  anomalyNotes: z.string().optional(),
  invoiceInvestigation: z.any().optional(),
  investmentRecommendation: z.any().optional(),
  finalReport: z.any().optional(),
  managementReviewAnswer: z.string().optional(),
  managementReviewAnsweredAt: z.string().optional(),
  messages: z.array(z.any()),
  updatedAt: z.string(),
});
