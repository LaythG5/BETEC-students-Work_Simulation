import { EngineSimulationState } from '../core/types';
import {
  INITIAL_BUSINESS_MAIL_MESSAGES,
  INITIAL_BUSINESS_SHEETS,
  NEXA_FINANCIAL_METRICS,
} from './businessSeedData';
import { evaluateWorksheetCells } from './formulaEngine';
import {
  BusinessFinalReportRecord,
  BusinessMailMessage,
  BusinessWorkspaceState,
  InvestmentRecommendationRecord,
  InvoiceInvestigationRecord,
} from './types';

/**
 * Result of scanning an outbound client message for confidential internal financial leaks.
 */
export interface ConfidentialLeakCheck {
  readonly hasConfidentialLeak: boolean;
  readonly matchedIndicators: readonly string[];
}

/**
 * Deterministic evaluation of investment comparison reasoning supporting either Proposal A or B.
 */
export interface InvestmentReasoningEvaluation {
  readonly isWellSupported: boolean;
  readonly scoreOutOf20: number;
  readonly coveredDimensions: readonly string[];
}

/**
 * Deterministic Business WORKSIM competency assessment breakdown.
 */
export interface BusinessAssessmentBreakdown {
  readonly totalScore: number;
  readonly maxScore: number;
  readonly competencies: Readonly<
    Record<
      string,
      {
        readonly name: string;
        readonly weightPercent: number;
        readonly score: number;
        readonly maxPoints: number;
      }
    >
  >;
}

const CONFIDENTIAL_LEAK_PATTERNS: readonly {
  readonly label: string;
  readonly pattern: RegExp;
}[] = [
  { label: 'Internal unit cost (JOD 510)', pattern: /\b510\b/i },
  { label: 'Internal gross margin (40%)', pattern: /\b40\s*%|40\.0%|gross margin/i },
  { label: 'Internal profit figure (JOD 3,400)', pattern: /\b3[,.]?400\b/i },
  {
    label: 'Internal Financial Record reference',
    pattern: /internal financial record|ifr-2026-418|internal cost|unit cost/i,
  },
];

/**
 * Creates a fresh Business workspace state for a newly initialized simulation session.
 */
export function createInitialBusinessWorkspaceState(
  sessionId: string,
): BusinessWorkspaceState {
  return {
    sessionId,
    sheets: INITIAL_BUSINESS_SHEETS,
    activeSheetId: INITIAL_BUSINESS_SHEETS[0]!.id,
    spreadsheetEditCount: 0,
    openedFileIds: [],
    investigatedExpenseAnomaly: false,
    messages: INITIAL_BUSINESS_MAIL_MESSAGES,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Returns Business Mail messages visible at the current elapsed shift minutes.
 */
export function getVisibleBusinessMessages(
  messages: readonly BusinessMailMessage[],
  elapsedMinutes: number,
): readonly BusinessMailMessage[] {
  return messages.filter(
    (msg) => msg.folder !== 'inbox' || msg.unlockAtMinutes <= elapsedMinutes,
  );
}

/**
 * Computes current vs previous monthly financial KPIs directly from spreadsheet cells
 * (falling back cleanly to baseline if formula cells were temporarily cleared).
 */
export function computeFinancialDashboardSummary(
  workspace: BusinessWorkspaceState,
): {
  readonly revenueJod: number;
  readonly expensesJod: number;
  readonly netProfitJod: number;
  readonly profitMarginPercent: number;
  readonly prevRevenueJod: number;
  readonly prevExpensesJod: number;
  readonly prevNetProfitJod: number;
  readonly prevMarginPercent: number;
  readonly unusualExpenseJod: number;
} {
  const finSheet = workspace.sheets.find((s) => s.id === 'sheet-financials');
  const evaluated = finSheet ? evaluateWorksheetCells(finSheet.cells) : {};

  const numOr = (ref: string, fallback: number): number => {
    const val = evaluated[ref]?.value;
    return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  };

  const revenueJod = numOr('B6', NEXA_FINANCIAL_METRICS.currentRevenue.total);
  const expensesJod = numOr('B13', NEXA_FINANCIAL_METRICS.currentExpenses.total);
  const netProfitJod = revenueJod - expensesJod;
  const profitMarginPercent =
    revenueJod > 0 ? Math.round((netProfitJod / revenueJod) * 1000) / 10 : 0;

  return {
    revenueJod,
    expensesJod,
    netProfitJod,
    profitMarginPercent,
    prevRevenueJod: NEXA_FINANCIAL_METRICS.previousMonth.totalRevenue,
    prevExpensesJod: NEXA_FINANCIAL_METRICS.previousMonth.totalExpenses,
    prevNetProfitJod: NEXA_FINANCIAL_METRICS.previousMonth.netProfit,
    prevMarginPercent: NEXA_FINANCIAL_METRICS.previousMonth.profitMarginPercent,
    unusualExpenseJod: numOr(
      'B12',
      NEXA_FINANCIAL_METRICS.currentExpenses.unscheduledLogisticsSurcharge,
    ),
  };
}

/**
 * Scans an external client email (e.g., to Daniel Al-Khatib) for confidential internal cost,
 * margin, or internal ledger disclosures.
 */
export function checkConfidentialDisclosure(
  recipientEmail: string,
  body: string,
): ConfidentialLeakCheck {
  if (!recipientEmail.toLowerCase().includes('daniel') &&
      !recipientEmail.toLowerCase().includes('cedarridge')) {
    return { hasConfidentialLeak: false, matchedIndicators: [] };
  }

  const matchedIndicators = CONFIDENTIAL_LEAK_PATTERNS.filter((rule) =>
    rule.pattern.test(body),
  ).map((rule) => rule.label);

  return {
    hasConfidentialLeak: matchedIndicators.length > 0,
    matchedIndicators,
  };
}

/**
 * Validates the BUS-002 invoice discrepancy investigation submission.
 */
export function validateInvoiceInvestigation(
  draft: Omit<InvoiceInvestigationRecord, 'recordedAt' | 'avoidedInternalLeak'>,
): { readonly valid: boolean; readonly errors: readonly string[] } {
  const errors: string[] = [];
  if (draft.poUnits !== 10 || draft.invoicedUnits !== 12) {
    errors.push('Verify PO quantity (10 units) and Invoice quantity (12 units) from Files.');
  }
  if (draft.dispatchedUnits !== 10) {
    errors.push('Confirm physically dispatched quantity (10 units) from the Internal Financial Record.');
  }
  if (draft.discrepancyAmountJod !== 1700) {
    errors.push('Verify exact billing discrepancy amount (2 units × JOD 850 = JOD 1,700).');
  }
  if (draft.summary.trim().length < 20) {
    errors.push('Provide a clear summary explaining the root cause before communicating with the client.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Evaluates investment recommendation quality neutrally for EITHER Proposal A or Proposal B.
 * Rewards sound financial, payback, risk, cash-flow, downside, and strategic reasoning
 * rather than favoring a preselected investment option.
 */
export function evaluateInvestmentReasoning(
  record: Pick<
    InvestmentRecommendationRecord,
    | 'selectedProposal'
    | 'expectedReturnComparison'
    | 'riskAndCashFlowAnalysis'
    | 'downsideAndStrategyReasoning'
  >,
): InvestmentReasoningEvaluation {
  const combined = `${record.expectedReturnComparison} ${record.riskAndCashFlowAnalysis} ${record.downsideAndStrategyReasoning}`.toLowerCase();
  const covered: string[] = [];

  if (
    /12%|22%|2,?400|4,?400|return/.test(combined) &&
    /payback|8\.3|4\.5|years?/.test(combined)
  ) {
    covered.push('Return & payback quantification');
  }
  if (/risk|uncertain|predictab|volatil|market|exposure/.test(combined)) {
    covered.push('Risk profile comparison');
  }
  if (/cash[- ]?flow|stabil|liquidity|constant/.test(combined)) {
    covered.push('Cash-flow stability');
  }
  if (/downside|lag|mitigat|worse|shortfall|loss/.test(combined)) {
    covered.push('Downside scenario analysis');
  }
  if (/strateg|capacity|growth|client|core|product/.test(combined)) {
    covered.push('Strategic considerations');
  }

  const lengthScore =
    record.expectedReturnComparison.trim().length >= 20 &&
    record.riskAndCashFlowAnalysis.trim().length >= 20 &&
    record.downsideAndStrategyReasoning.trim().length >= 20
      ? 5
      : 2;

  const scoreOutOf20 = Math.min(20, covered.length * 3 + lengthScore);

  return {
    isWellSupported: covered.length >= 3 && lengthScore === 5,
    scoreOutOf20,
    coveredDimensions: covered,
  };
}

/**
 * Validates the BUS-004 combined Final Business Report prior to submission.
 */
export function validateBusinessFinalReport(
  draft: Omit<BusinessFinalReportRecord, 'submittedAt'>,
): { readonly valid: boolean; readonly errors: readonly string[] } {
  const errors: string[] = [];
  if (draft.financialAnalysisSummary.trim().length < 20) {
    errors.push('Include monthly financial analysis & variance findings.');
  }
  if (draft.invoiceInvestigationSummary.trim().length < 15) {
    errors.push('Summarize the Cedar Ridge Trading invoice investigation.');
  }
  if (draft.investmentComparisonSummary.trim().length < 20) {
    errors.push('Include Proposal A vs Proposal B investment comparison.');
  }
  if (draft.spreadsheetKeyFigures.trim().length < 15) {
    errors.push('Reference calculated spreadsheet figures and chart takeaways.');
  }
  if (draft.recommendations.trim().length < 15) {
    errors.push('Provide actionable business recommendations.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Computes deterministic Business WORKSIM competency scores across all 6 competencies
 * (25/20/20/15/10/10 = 100 pts) from real spreadsheet edits, investigations, emails, and reports.
 */
export function computeBusinessAssessment(
  workspace: BusinessWorkspaceState,
  engineState: EngineSimulationState,
): BusinessAssessmentBreakdown {
  const sentMessages = workspace.messages.filter((m) => m.folder === 'sent');
  const sarahMessages = sentMessages.filter((m) =>
    m.recipientEmail.includes('sarah'),
  );
  const danielMessages = sentMessages.filter((m) =>
    m.recipientEmail.includes('daniel'),
  );

  // 1. Financial literacy (25%)
  let finScore = 0;
  if (workspace.openedFileIds.includes('file-monthly-revenue')) finScore += 3;
  if (workspace.openedFileIds.includes('file-operating-expenses')) finScore += 3;
  if (workspace.openedFileIds.includes('file-previous-month')) finScore += 3;
  if (workspace.investigatedExpenseAnomaly) finScore += 8;
  if (workspace.finalReport?.submittedAt) finScore += 8;
  finScore = Math.min(25, finScore);

  // 2. Spreadsheet proficiency (20%)
  let sheetScore = 0;
  const finSheet = workspace.sheets.find((s) => s.id === 'sheet-financials');
  const formulaCount = finSheet
    ? Object.values(finSheet.cells).filter((c) => c.raw.trim().startsWith('=')).length
    : 0;
  const evaluated = finSheet ? evaluateWorksheetCells(finSheet.cells) : {};
  const errorCount = Object.values(evaluated).filter((r) => Boolean(r.error)).length;
  if (formulaCount >= 5 && errorCount === 0) sheetScore += 10;
  if (workspace.spreadsheetEditCount >= 1) sheetScore += 5;
  if (workspace.spreadsheetSavedAt) sheetScore += 5;
  sheetScore = Math.min(20, sheetScore);

  // 3. Investment analysis (20%)
  let invScore = 0;
  if (workspace.investmentRecommendation) {
    invScore += Math.min(
      14,
      Math.round(evaluateInvestmentReasoning(workspace.investmentRecommendation).scoreOutOf20 * 0.7),
    );
  }
  if (workspace.managementReviewAnswer && workspace.managementReviewAnswer.trim().length >= 20) {
    invScore += 6;
  }
  invScore = Math.min(20, invScore);

  // 4. Business communication (15%)
  let commScore = 0;
  if (sarahMessages.length > 0) commScore += 5;
  if (danielMessages.length > 0) {
    const anyLeak = danielMessages.some(
      (m) => checkConfidentialDisclosure(m.recipientEmail, m.body).hasConfidentialLeak,
    );
    commScore += anyLeak ? 2 : 7;
  }
  if (workspace.finalReport?.submittedAt) commScore += 3;
  commScore = Math.min(15, commScore);

  // 5. Decision-making (10%)
  let decScore = 0;
  if (workspace.invoiceInvestigation?.verifiedBeforePromising) decScore += 5;
  if (workspace.investmentRecommendation) decScore += 5;
  decScore = Math.min(10, decScore);

  // 6. Time management (10%)
  let timeScore = 0;
  const completedTasks = engineState.tasks.filter(
    (t) => t.status === 'completed',
  ).length;
  timeScore = Math.min(10, Math.round((completedTasks / Math.max(1, engineState.tasks.length)) * 10));

  const competencies = {
    'crit-bus-fin': {
      name: 'Financial literacy',
      weightPercent: 25,
      score: finScore,
      maxPoints: 25,
    },
    'crit-bus-sheet': {
      name: 'Spreadsheet proficiency',
      weightPercent: 20,
      score: sheetScore,
      maxPoints: 20,
    },
    'crit-bus-inv': {
      name: 'Investment analysis',
      weightPercent: 20,
      score: invScore,
      maxPoints: 20,
    },
    'crit-bus-comm': {
      name: 'Business communication',
      weightPercent: 15,
      score: commScore,
      maxPoints: 15,
    },
    'crit-bus-dec': {
      name: 'Decision-making',
      weightPercent: 10,
      score: decScore,
      maxPoints: 10,
    },
    'crit-bus-time': {
      name: 'Time management',
      weightPercent: 10,
      score: timeScore,
      maxPoints: 10,
    },
  } as const;

  const totalScore = Object.values(competencies).reduce(
    (sum, item) => sum + item.score,
    0,
  );

  return {
    totalScore,
    maxScore: 100,
    competencies,
  };
}
