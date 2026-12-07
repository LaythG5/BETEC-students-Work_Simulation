import { describe, expect, it } from 'vitest';
import { AuthService } from '@/src/modules/auth';
import { MemoryStorageAdapter } from '@/src/services/storage/StorageAdapter';
import { SimulationTrack } from '@/src/types';
import {
  ScenarioSchema,
  ScenarioService,
  SimulationRepository,
  SimulationService,
} from '../core';
import {
  checkConfidentialDisclosure,
  computeBusinessAssessment,
  computeFinancialDashboardSummary,
  createInitialBusinessWorkspaceState,
  evaluateInvestmentReasoning,
  getVisibleBusinessMessages,
  validateBusinessFinalReport,
  validateInvoiceInvestigation,
} from './businessRules';
import { BUSINESS_WORKSIM_SCENARIO } from './businessScenario';
import { INITIAL_BUSINESS_FILES } from './businessSeedData';
import { evaluateSafeFormula, evaluateWorksheetCells } from './formulaEngine';

describe('Business WORKSIM Scenario, Safe Formula Engine & Rules', () => {
  it('passes ScenarioSchema validation with 6 weighted competencies totaling 100 pts and all 9 files', () => {
    const parsed = ScenarioSchema.safeParse(BUSINESS_WORKSIM_SCENARIO);
    expect(parsed.success).toBe(true);
    expect(BUSINESS_WORKSIM_SCENARIO.company).toBe('Nexa Business Solutions');
    expect(BUSINESS_WORKSIM_SCENARIO.role).toBe('Junior Business Operations Associate');
    expect(BUSINESS_WORKSIM_SCENARIO.manager).toContain('Sarah Mitchell');

    const totalRubricWeight = BUSINESS_WORKSIM_SCENARIO.assessmentRubric.reduce(
      (sum, item) => sum + item.maxPoints,
      0,
    );
    expect(totalRubricWeight).toBe(100);
    expect(INITIAL_BUSINESS_FILES).toHaveLength(9);
  });

  it('evaluates SUM, AVERAGE, MIN, MAX, percentages, and arithmetic safely while catching cycles and blocked syntax', () => {
    const sheet = evaluateWorksheetCells({
      A1: { raw: '100' },
      A2: { raw: '200' },
      A3: { raw: '300' },
      B1: { raw: '=SUM(A1:A3)' },
      B2: { raw: '=AVERAGE(A1:A3)' },
      B3: { raw: '=MIN(A1:A3)' },
      B4: { raw: '=MAX(A1:A3)' },
      B5: { raw: '=(B1-A1)/B1' },
      C1: { raw: '=C2+1' },
      C2: { raw: '=C1+1' },
      D1: { raw: '=10/0' },
      E1: { raw: '=alert(1)' },
    });

    expect(sheet.B1?.value).toBe(600);
    expect(sheet.B2?.value).toBe(200);
    expect(sheet.B3?.value).toBe(100);
    expect(sheet.B4?.value).toBe(300);
    expect(sheet.B5?.value).toBeCloseTo(500 / 600, 6);
    expect(sheet.C1?.error).toBe('#REF!');
    expect(sheet.D1?.error).toBe('#DIV/0!');
    expect(sheet.E1?.error).toBe('#NAME?');

    expect(() =>
      evaluateSafeFormula('=window.location', () => 0),
    ).toThrow('#ERROR!');
  });

  it('produces consistent JOD monthly financials and flags the JOD 9,000 logistics anomaly', () => {
    const ws = createInitialBusinessWorkspaceState('session-bus-fin');
    const summary = computeFinancialDashboardSummary(ws);

    expect(summary.revenueJod).toBe(100_000);
    expect(summary.expensesJod).toBe(80_000);
    expect(summary.netProfitJod).toBe(20_000);
    expect(summary.profitMarginPercent).toBe(20);
    expect(summary.prevRevenueJod).toBe(95_000);
    expect(summary.prevExpensesJod).toBe(68_400);
    expect(summary.prevNetProfitJod).toBe(26_600);
    expect(summary.prevMarginPercent).toBe(28);
    expect(summary.unusualExpenseJod).toBe(9_000);

    // Timed messages unlock progressively
    expect(getVisibleBusinessMessages(ws.messages, 0).map((m) => m.id)).toEqual([
      'mail-bus-0900',
    ]);
    expect(getVisibleBusinessMessages(ws.messages, 435)).toHaveLength(6);
  });

  it('detects confidential internal unit cost/margin leaks when replying to Daniel', () => {
    const leak = checkConfidentialDisclosure(
      'daniel@cedarridge-client.demo',
      'Our Internal Financial Record shows unit cost is JOD 510 with a 40% gross margin.',
    );
    expect(leak.hasConfidentialLeak).toBe(true);
    expect(leak.matchedIndicators.length).toBeGreaterThanOrEqual(2);

    const safe = checkConfidentialDisclosure(
      'daniel@cedarridge-client.demo',
      'Thank you Daniel. We verified PO-2026-418 and dispatch records confirm 10 units were delivered for JOD 8,500; we are issuing a corrected invoice for INV-2026-889 removing the 2 extra units.',
    );
    expect(safe.hasConfidentialLeak).toBe(false);

    expect(
      validateInvoiceInvestigation({
        poUnits: 10,
        invoicedUnits: 12,
        dispatchedUnits: 10,
        discrepancyAmountJod: 1700,
        summary:
          'PO-2026-418 authorized 10 units and 10 were dispatched, whereas INV-2026-889 overbilled 12 units by JOD 1,700.',
        verifiedBeforePromising: true,
      }).valid,
    ).toBe(true);
  });

  it('evaluates Proposal A and Proposal B neutrally without preselecting a winner', () => {
    const reasoningA = evaluateInvestmentReasoning({
      selectedProposal: 'A',
      expectedReturnComparison:
        'Proposal A returns JOD 2,400/yr (12%) with an 8.33-year payback vs Proposal B at 22% and 4.55 years.',
      riskAndCashFlowAnalysis:
        'Proposal A offers higher cash-flow stability and lower operational risk compared to market launch uncertainty.',
      downsideAndStrategyReasoning:
        'Downside is slower payback, yet stronger core capacity preserves liquidity for core enterprise clients.',
    });

    const reasoningB = evaluateInvestmentReasoning({
      selectedProposal: 'B',
      expectedReturnComparison:
        'Proposal B projects JOD 4,400/yr (22%) and a faster 4.55-year payback compared to Proposal A at 12% and 8.33 years.',
      riskAndCashFlowAnalysis:
        'Proposal B carries higher market risk and lower initial cash-flow stability than equipment expansion.',
      downsideAndStrategyReasoning:
        'To mitigate downside shortfall if customer adoption lags, stage rollout spend while pursuing strategic product growth.',
    });

    expect(reasoningA.isWellSupported).toBe(true);
    expect(reasoningB.isWellSupported).toBe(true);
    expect(reasoningA.scoreOutOf20).toBe(reasoningB.scoreOutOf20);
  });

  it('validates BUS-004 combined final report and computes deterministic non-hardcoded assessment', () => {
    const storage = new MemoryStorageAdapter();
    const auth = new AuthService(storage);
    const scenarios = new ScenarioService([BUSINESS_WORKSIM_SCENARIO]);
    const repository = new SimulationRepository(storage);
    const service = new SimulationService(repository, scenarios, auth);
    const { user: student } = auth.loginAsDemoUser('usr-student-1');
    if (!student) throw new Error('Expected demo student user');

    const engineState = service.startSimulation(student, {
      studentId: student.id,
      track: SimulationTrack.Business,
      scenarioId: BUSINESS_WORKSIM_SCENARIO.id,
    });
    const progressedEngineState = service.submitEventAction(student, {
      sessionId: engineState.sessionId,
      eventId: 'evt-bus-onboarding',
      actionId: 'act-bus-ack-onboarding',
    });

    const baseWs = createInitialBusinessWorkspaceState(progressedEngineState.sessionId);
    const initialScore = computeBusinessAssessment(baseWs, progressedEngineState);
    // Initially only baseline formula presence + 1/6 tasks score lightly
    expect(initialScore.totalScore).toBeLessThan(20);

    const finalDraft = {
      financialAnalysisSummary:
        'October revenue rose to JOD 100,000 (+5.3% MoM), but expenses jumped to JOD 80,000 due to an unscheduled JOD 9,000 logistics surcharge, dropping margin from 28% to 20%.',
      invoiceInvestigationSummary:
        'Confirmed PO-2026-418 and warehouse dispatch were 10 units (JOD 8,500) while INV-2026-889 billed 12 units (JOD 10,200). Responded professionally without leaking internal margins.',
      investmentComparisonSummary:
        'Compared Proposal A (12%, 8.33 yrs, lower risk) vs Proposal B (22%, 4.55 yrs, higher uncertainty) and recommended Proposal B with gated marketing milestones.',
      spreadsheetKeyFigures:
        'Verified SUM, AVERAGE, MIN, MAX, Net Profit (JOD 20,000), and Profit Margin (20.0%) plus live chart.',
      recommendations:
        'Audit batch EXP-44 freight billing, issue a credit note for INV-2026-889, and gate Proposal B launch tranches.',
      includesChartSnapshot: true,
    };
    expect(validateBusinessFinalReport(finalDraft).valid).toBe(true);

    const progressedWs = {
      ...baseWs,
      openedFileIds: [
        'file-monthly-revenue',
        'file-operating-expenses',
        'file-previous-month',
        'file-purchase-order',
        'file-invoice',
        'file-internal-record',
      ],
      investigatedExpenseAnomaly: true,
      spreadsheetEditCount: 2,
      spreadsheetSavedAt: '2026-10-14T09:45:00.000Z',
      invoiceInvestigation: {
        poUnits: 10,
        invoicedUnits: 12,
        dispatchedUnits: 10,
        discrepancyAmountJod: 1700,
        summary: 'Verified 2-unit duplicate billing error internally.',
        verifiedBeforePromising: true,
        avoidedInternalLeak: true,
        recordedAt: '2026-10-14T11:00:00.000Z',
      },
      investmentRecommendation: {
        selectedProposal: 'B' as const,
        proposalAPaybackYears: 8.33,
        proposalBPaybackYears: 4.55,
        expectedReturnComparison:
          'Proposal B yields JOD 4,400/yr (22%) and 4.55-year payback vs Proposal A 12% and 8.33 years.',
        riskAndCashFlowAnalysis:
          'Market risk and cash-flow volatility are higher than Proposal A.',
        downsideAndStrategyReasoning:
          'Mitigate downside adoption shortfall by capping launch tranches while driving strategic new revenue growth.',
        submittedAt: '2026-10-14T12:50:00.000Z',
      },
      finalReport: {
        ...finalDraft,
        submittedAt: '2026-10-14T14:40:00.000Z',
      },
      managementReviewAnswer:
        'Biggest risk of Proposal B is slower customer adoption compressing cash flow; mitigate via pre-launch pilot signoffs.',
      messages: [
        ...baseWs.messages,
        {
          id: 'sent-sarah',
          folder: 'sent' as const,
          senderName: 'Junior Business Operations Associate',
          senderEmail: 'ops.associate@nexabiz.demo',
          recipientName: 'Sarah Mitchell',
          recipientEmail: 'sarah.mitchell@nexabiz.demo',
          subject: 'BUS-001 Analysis',
          body: 'Revenue is JOD 100,000, expenses JOD 80,000, net profit JOD 20,000, margin 20.0%, with JOD 9,000 logistics surcharge flagged.',
          simulatedTimestamp: '09:50',
          unlockAtMinutes: 0,
          read: true,
        },
        {
          id: 'sent-daniel',
          folder: 'sent' as const,
          senderName: 'Junior Business Operations Associate',
          senderEmail: 'ops.associate@nexabiz.demo',
          recipientName: 'Daniel Al-Khatib',
          recipientEmail: 'daniel@cedarridge-client.demo',
          subject: 'Re: INV-2026-889',
          body: 'We verified PO-2026-418 and dispatch of 10 units (JOD 8,500) and are issuing a corrected invoice removing the 2 duplicate units.',
          simulatedTimestamp: '11:05',
          unlockAtMinutes: 0,
          read: true,
        },
      ],
    };

    const progressedScore = computeBusinessAssessment(progressedWs, progressedEngineState);
    expect(progressedScore.totalScore).toBeGreaterThan(75);
    expect(progressedScore.totalScore).toBeLessThanOrEqual(100);
    expect(Object.keys(progressedScore.competencies)).toHaveLength(6);
  });
});
