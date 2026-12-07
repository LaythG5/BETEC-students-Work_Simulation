import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  TrendingUp,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Tabs,
  Textarea,
  useToastStore,
} from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { ClockService, useSimulationStore } from '../../core';
import {
  computeFinancialDashboardSummary,
  evaluateInvestmentReasoning,
  validateBusinessFinalReport,
} from '../businessRules';
import { NEXA_FINANCIAL_METRICS } from '../businessSeedData';
import { useBusinessWorkspaceStore } from '../businessWorkspaceStore';

type FinanceTab = 'overview' | 'investments' | 'report' | 'review';

/**
 * Business Finance application presenting live monthly KPIs, cash flow,
 * expense anomaly investigation (BUS-001), Proposal A vs B comparison (BUS-003),
 * Combined Final Business Report (BUS-004), and 16:15 Management Review defense.
 */
export function BusinessFinanceApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const recordWorkspaceAction = useSimulationStore(
    (state) => state.recordWorkspaceAction,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  const workspace = useBusinessWorkspaceStore((state) => state.workspace);
  const initForSession = useBusinessWorkspaceStore(
    (state) => state.initForSession,
  );
  const recordExpenseAnomalyInvestigation = useBusinessWorkspaceStore(
    (state) => state.recordExpenseAnomalyInvestigation,
  );
  const submitInvestmentRecommendation = useBusinessWorkspaceStore(
    (state) => state.submitInvestmentRecommendation,
  );
  const submitFinalReport = useBusinessWorkspaceStore(
    (state) => state.submitFinalReport,
  );
  const submitManagementReview = useBusinessWorkspaceStore(
    (state) => state.submitManagementReview,
  );

  const [tab, setTab] = useState<FinanceTab>('overview');
  const [anomalyNotes, setAnomalyNotes] = useState('');

  // Investment analysis state (BUS-003) — neutral until student explicitly chooses Proposal A or B
  const [selectedProposal, setSelectedProposal] = useState<'A' | 'B' | null>(
    null,
  );
  const [returnComparison, setReturnComparison] = useState('');
  const [riskCashFlowAnalysis, setRiskCashFlowAnalysis] = useState('');
  const [downsideStrategy, setDownsideStrategy] = useState('');

  // Combined Final Business Report state (BUS-004)
  const [repFinancial, setRepFinancial] = useState('');
  const [repInvoice, setRepInvoice] = useState('');
  const [repInvestment, setRepInvestment] = useState('');
  const [repSpreadsheet, setRepSpreadsheet] = useState('');
  const [repRecommendations, setRepRecommendations] = useState('');
  const [repErrors, setRepErrors] = useState<readonly string[]>([]);

  // 16:15 Management Review state
  const [reviewAnswer, setReviewAnswer] = useState('');

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  useEffect(() => {
    if (!workspace) return;
    if (workspace.anomalyNotes) {
      setAnomalyNotes(workspace.anomalyNotes);
    }
    if (workspace.investmentRecommendation) {
      setSelectedProposal(workspace.investmentRecommendation.selectedProposal);
      setReturnComparison(workspace.investmentRecommendation.expectedReturnComparison);
      setRiskCashFlowAnalysis(workspace.investmentRecommendation.riskAndCashFlowAnalysis);
      setDownsideStrategy(workspace.investmentRecommendation.downsideAndStrategyReasoning);
    }
    if (workspace.finalReport) {
      setRepFinancial(workspace.finalReport.financialAnalysisSummary);
      setRepInvoice(workspace.finalReport.invoiceInvestigationSummary);
      setRepInvestment(workspace.finalReport.investmentComparisonSummary);
      setRepSpreadsheet(workspace.finalReport.spreadsheetKeyFigures);
      setRepRecommendations(workspace.finalReport.recommendations);
    }
    if (workspace.managementReviewAnswer) {
      setReviewAnswer(workspace.managementReviewAnswer);
    }
  }, [
    workspace?.sessionId,
    workspace?.anomalyNotes,
    workspace?.investmentRecommendation,
    workspace?.finalReport,
    workspace?.managementReviewAnswer,
  ]);

  const summary = useMemo(() => {
    if (!workspace) return null;
    return computeFinancialDashboardSummary(workspace);
  }, [workspace]);

  if (!activeState || !workspace || !summary) {
    return (
      <div className="p-6">
        <EmptyState
          title="Finance module unavailable"
          description="Start a Business WORKSIM shift to view financial records."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  const clockLabel = ClockService.formatClockDisplay(
    activeState.simulatedCurrentTime,
  );
  const revDiff = summary.revenueJod - summary.prevRevenueJod;
  const profitDiff = summary.netProfitJod - summary.prevNetProfitJod;
  const { A, B, disclosure } = NEXA_FINANCIAL_METRICS.proposals;

  const unusualJod = summary.unusualExpenseJod;

  function handleRecordAnomaly() {
    if (anomalyNotes.trim().length < 20) {
      pushToast({
        title: 'Investigation detail required',
        description:
          'Explain the JOD 9,000 logistics surcharge variance vs September (JOD 1,200).',
        tone: 'warning',
      });
      return;
    }

    recordExpenseAnomalyInvestigation(anomalyNotes.trim());
    recordWorkspaceAction(user, {
      appId: 'app-bus-finance',
      actionKey: 'investigate:anomaly',
      artifactType: 'decision',
      summary: `Investigated October Logistics Surcharge anomaly (JOD ${unusualJod.toLocaleString()} vs JOD 1,200 prior month): ${anomalyNotes.trim()}`,
      sourceTaskId: 'tsk-bus-001',
      criteriaPoints: { 'crit-bus-fin': 8 },
    });

    notify({
      title: 'Expense Anomaly Documented',
      message: 'Logistics variance investigation recorded in evidence.',
      tone: 'success',
    });
    pushToast({
      title: 'Anomaly Logged',
      description: 'Saved investigation findings for Sarah Mitchell.',
      tone: 'success',
    });
  }

  function handleSubmitInvestment() {
    if (!selectedProposal) {
      pushToast({
        title: 'Select an investment proposal',
        description:
          'Choose either Proposal A or Proposal B based on your analysis before submitting.',
        tone: 'warning',
      });
      return;
    }

    const draft = {
      selectedProposal,
      proposalAPaybackYears: A.paybackYears,
      proposalBPaybackYears: B.paybackYears,
      expectedReturnComparison: returnComparison.trim(),
      riskAndCashFlowAnalysis: riskCashFlowAnalysis.trim(),
      downsideAndStrategyReasoning: downsideStrategy.trim(),
    };

    const evalResult = evaluateInvestmentReasoning(draft);
    if (
      draft.expectedReturnComparison.length < 15 ||
      draft.riskAndCashFlowAnalysis.length < 15 ||
      draft.downsideAndStrategyReasoning.length < 15
    ) {
      pushToast({
        title: 'Complete all comparison fields',
        description:
          'Compare return/payback, risk/cash-flow stability, and downside/strategy before submitting.',
        tone: 'warning',
      });
      return;
    }

    submitInvestmentRecommendation({
      ...draft,
      submittedAt: clockLabel,
    });

    recordWorkspaceAction(user, {
      appId: 'app-bus-finance',
      actionKey: `investment:recommend-${selectedProposal}`,
      artifactType: 'decision',
      summary: `Recommended Investment Proposal ${selectedProposal} (Budget JOD 20,000; dimensions covered: ${evalResult.coveredDimensions.join(', ') || 'baseline'}).`,
      completeTaskIds: ['tsk-bus-003'],
      activateTaskIds: ['tsk-bus-004'],
      criteriaPoints: {
        'crit-bus-inv': Math.round(evalResult.scoreOutOf20 * 0.7),
        'crit-bus-dec': 5,
      },
    });

    notify({
      title: `Proposal ${selectedProposal} Recommendation Recorded`,
      message: 'Reasoning evaluated and preserved in evidence.',
      tone: 'success',
    });
    pushToast({
      title: 'Investment Analysis Submitted',
      description: `Proposal ${selectedProposal} recommendation saved.`,
      tone: 'success',
    });
  }

  function handleSubmitFinalReport() {
    const draft = {
      financialAnalysisSummary: repFinancial.trim(),
      invoiceInvestigationSummary: repInvoice.trim(),
      investmentComparisonSummary: repInvestment.trim(),
      spreadsheetKeyFigures: repSpreadsheet.trim(),
      recommendations: repRecommendations.trim(),
      includesChartSnapshot: true,
    };

    const check = validateBusinessFinalReport(draft);
    if (!check.valid) {
      setRepErrors(check.errors);
      return;
    }

    setRepErrors([]);
    submitFinalReport({
      ...draft,
      submittedAt: clockLabel,
    });

    recordWorkspaceAction(user, {
      appId: 'app-bus-finance',
      actionKey: 'submit:business-final-report',
      artifactType: 'document',
      summary: `Submitted Combined Final Business Report (BUS-004) covering October profitability, invoice discrepancy, Proposal ${workspace?.investmentRecommendation?.selectedProposal ?? selectedProposal}, and spreadsheet charts.`,
      completeTaskIds: ['tsk-bus-004'],
      activateTaskIds: ['tsk-bus-review'],
      criteriaPoints: { 'crit-bus-fin': 8, 'crit-bus-comm': 3 },
    });

    notify({
      title: 'Combined Business Report Submitted',
      message: 'Delivered to Sarah Mitchell.',
      tone: 'success',
    });
  }

  function handleSubmitReview() {
    if (reviewAnswer.trim().length < 20) {
      pushToast({
        title: 'Provide complete risk explanation',
        description:
          'Reference the primary risk of your chosen investment proposal and how to mitigate it.',
        tone: 'warning',
      });
      return;
    }

    submitManagementReview(reviewAnswer.trim(), clockLabel);
    recordWorkspaceAction(user, {
      appId: 'app-bus-finance',
      actionKey: 'submit:management-review',
      artifactType: 'message',
      summary: `Management Review (16:15): Defended key risk for Proposal ${workspace?.investmentRecommendation?.selectedProposal ?? selectedProposal}.`,
      completeTaskIds: ['tsk-bus-review'],
      criteriaPoints: { 'crit-bus-inv': 6, 'crit-bus-comm': 3 },
    });

    notify({
      title: 'Management Review Completed',
      message: 'Your risk defense has been logged for Sarah Mitchell.',
      tone: 'success',
    });
  }

  const chosenCode =
    workspace.investmentRecommendation?.selectedProposal ?? selectedProposal;

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Nexa Financial & Investment Console</span>
          </h3>
          <p className="text-xs text-slate-500">
            Live financial KPIs (JOD), cash flow, anomaly review, and capital allocation.
          </p>
        </div>

        <Tabs
          ariaLabel="Finance sections"
          activeId={tab}
          onChange={setTab}
          items={[
            { id: 'overview', label: 'Financial Overview' },
            { id: 'investments', label: 'Investment A vs B' },
            { id: 'report', label: 'Final Report' },
            { id: 'review', label: '16:15 Review' },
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
            ? 'Resume the simulation from the workspace header bar to submit financial analyses.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Financial analyses, investment recommendations, and reports are locked for assessment review.'}
        </Alert>
      )}

      {tab === 'overview' && (
        <div className="space-y-4">
          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
              <p className="text-xs text-slate-500">Monthly Revenue</p>
              <p className="mt-1 text-lg font-bold font-mono text-slate-900 tabular-nums">
                JOD {summary.revenueJod.toLocaleString('en-US')}
              </p>
              <p className="mt-1 text-[11px] text-emerald-700 font-mono tabular-nums">
                {revDiff >= 0 ? '+' : ''}
                {revDiff.toLocaleString('en-US')} vs Sep
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
              <p className="text-xs text-slate-500">Operating Expenses</p>
              <p className="mt-1 text-lg font-bold font-mono text-slate-900 tabular-nums">
                JOD {summary.expensesJod.toLocaleString('en-US')}
              </p>
              <p className="mt-1 text-[11px] text-amber-700 font-mono tabular-nums">
                +{(summary.expensesJod - summary.prevExpensesJod).toLocaleString('en-US')} vs Sep
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
              <p className="text-xs text-slate-500">Net Profit</p>
              <p className="mt-1 text-lg font-bold font-mono text-slate-900 tabular-nums">
                JOD {summary.netProfitJod.toLocaleString('en-US')}
              </p>
              <p className="mt-1 text-[11px] text-rose-700 font-mono tabular-nums">
                {profitDiff >= 0 ? '+' : ''}
                {profitDiff.toLocaleString('en-US')} vs Sep
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
              <p className="text-xs text-slate-500">Profit Margin</p>
              <p className="mt-1 text-lg font-bold font-mono text-slate-900 tabular-nums">
                {summary.profitMarginPercent.toFixed(1)}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                Sep baseline: {summary.prevMarginPercent.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Cash Flow Summary */}
          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2">
            <h4 className="text-xs font-bold text-slate-900">
              October Operating Cash Flow Summary
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Opening Cash</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums">
                  JOD {NEXA_FINANCIAL_METRICS.cashFlow.openingCashJod.toLocaleString('en-US')}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Operating Inflows</p>
                <p className="font-mono font-semibold text-emerald-700 tabular-nums">
                  +JOD {NEXA_FINANCIAL_METRICS.cashFlow.operatingInflowsJod.toLocaleString('en-US')}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Operating Outflows</p>
                <p className="font-mono font-semibold text-rose-700 tabular-nums">
                  -JOD {NEXA_FINANCIAL_METRICS.cashFlow.operatingOutflowsJod.toLocaleString('en-US')}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Closing Cash</p>
                <p className="font-mono font-bold text-slate-900 tabular-nums">
                  JOD {NEXA_FINANCIAL_METRICS.cashFlow.closingCashJod.toLocaleString('en-US')}
                </p>
              </div>
            </div>
          </div>

          {/* Anomaly Investigation (BUS-001) */}
          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  <span>Unusual Expense Variance Check (BUS-001)</span>
                </h4>
                <p className="mt-1 text-xs text-slate-600">
                  External Logistics Surcharge jumped to{' '}
                  <span className="font-mono font-bold text-slate-900">
                    JOD {summary.unusualExpenseJod.toLocaleString('en-US')}
                  </span>{' '}
                  vs JOD 1,200 in September (+650%). Document your investigation before assuming it is normal.
                </p>
              </div>
              {workspace.investigatedExpenseAnomaly && (
                <Badge tone="success">Investigated</Badge>
              )}
            </div>

            <Textarea
              label="Expense Anomaly Findings"
              rows={2}
              disabled={isReadOnly}
              placeholder="Explain why net profit fell despite higher revenue and note the duplicate third-party logistics batch from Operating Expenses footnotes..."
              value={anomalyNotes}
              onChange={(e) => setAnomalyNotes(e.target.value)}
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="primary"
                disabled={isReadOnly}
                onClick={handleRecordAnomaly}
              >
                Log Anomaly Investigation
              </Button>
            </div>
          </div>
        </div>
      )}

      {tab === 'investments' && (
        <div className="space-y-4">
          <Alert tone="info" title="Illustrative Assumption Disclosure">
            {disclosure}
          </Alert>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[A, B].map((prop) => (
              <div
                key={prop.code}
                className={`border rounded-xl p-4 bg-white space-y-2.5 ${
                  selectedProposal === prop.code
                    ? 'border-blue-600 ring-1 ring-blue-600'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900">{prop.name}</h4>
                  <Badge tone={prop.code === 'A' ? 'info' : 'warning'}>
                    {prop.illustrativeReturnPercent}% Return
                  </Badge>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs border-t border-slate-200 pt-2.5">
                  <div>
                    <dt className="text-slate-500">Investment</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      JOD {prop.investmentJod.toLocaleString('en-US')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Annual Return</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      JOD {prop.projectedAnnualReturnJod.toLocaleString('en-US')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Simple Payback</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {prop.paybackYears} years
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Risk Profile</dt>
                    <dd className="font-medium text-slate-800">{prop.riskLevel}</dd>
                  </div>
                </dl>
                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Cash Flow:</span>{' '}
                  {prop.cashFlowStability}
                </p>
                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Downside:</span>{' '}
                  {prop.potentialDownside}
                </p>
              </div>
            ))}
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>Submit Investment Recommendation (BUS-003)</span>
              </h4>
              {workspace.investmentRecommendation && (
                <Badge tone="success">
                  Recommended Proposal {workspace.investmentRecommendation.selectedProposal}
                </Badge>
              )}
            </div>

            <p className="text-xs text-slate-600">
              Either Proposal A or Proposal B is defensible when backed by clear payback, risk, cash-flow, downside, and strategic analysis.
            </p>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={selectedProposal === 'A' ? 'primary' : 'outline'}
                disabled={isReadOnly}
                onClick={() => setSelectedProposal('A')}
              >
                Select Proposal A (12% · Lower Risk)
              </Button>
              <Button
                size="sm"
                variant={selectedProposal === 'B' ? 'primary' : 'outline'}
                disabled={isReadOnly}
                onClick={() => setSelectedProposal('B')}
              >
                Select Proposal B (22% · Higher Growth)
              </Button>
            </div>

            <Textarea
              label="Expected Return & Payback Comparison"
              rows={2}
              disabled={isReadOnly}
              placeholder="Compare 12% (JOD 2,400/yr, 8.33 yrs payback) vs 22% (JOD 4,400/yr, 4.55 yrs payback)..."
              value={returnComparison}
              onChange={(e) => setReturnComparison(e.target.value)}
            />
            <Textarea
              label="Risk & Cash-Flow Stability"
              rows={2}
              disabled={isReadOnly}
              placeholder="Address management's risk concern and predictable vs volatile cash flow..."
              value={riskCashFlowAnalysis}
              onChange={(e) => setRiskCashFlowAnalysis(e.target.value)}
            />
            <Textarea
              label="Potential Downside & Strategic Considerations"
              rows={2}
              disabled={isReadOnly}
              placeholder="Explain downside scenarios, mitigations, and long-term operational alignment..."
              value={downsideStrategy}
              onChange={(e) => setDownsideStrategy(e.target.value)}
            />

            <div className="flex justify-end">
              <Button
                size="sm"
                variant="primary"
                disabled={isReadOnly}
                onClick={handleSubmitInvestment}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {selectedProposal
                    ? `Submit Proposal ${selectedProposal} Recommendation`
                    : 'Select Proposal A or B to Submit'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {tab === 'report' && (
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>14:30 Combined Final Business Report (BUS-004)</span>
              </h4>
              <p className="text-xs text-slate-600">
                Consolidate financial analysis, invoice investigation, investment choice, spreadsheet figures, charts, and recommendations.
              </p>
            </div>
            {workspace.finalReport?.submittedAt && (
              <Badge tone="success">
                Submitted {workspace.finalReport.submittedAt}
              </Badge>
            )}
          </div>

          {repErrors.length > 0 && (
            <Alert tone="error" title="Complete all report sections">
              <ul className="list-disc pl-4 text-xs space-y-1">
                {repErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </Alert>
          )}

          <Textarea
            label="1. Monthly Financial Analysis & Expense Anomaly"
            rows={2}
            disabled={isReadOnly}
            placeholder="Summarize Oct vs Sep revenue, expenses, net profit, margin, and the JOD 9,000 logistics variance..."
            value={repFinancial}
            onChange={(e) => setRepFinancial(e.target.value)}
          />
          <Textarea
            label="2. Invoice Discrepancy Investigation (BUS-002)"
            rows={2}
            disabled={isReadOnly}
            placeholder="Summarize PO (10 units) vs Invoice (12 units) findings and confidentiality-safe client handling..."
            value={repInvoice}
            onChange={(e) => setRepInvoice(e.target.value)}
          />
          <Textarea
            label="3. Investment Comparison & Choice (BUS-003)"
            rows={2}
            disabled={isReadOnly}
            placeholder="Compare Proposal A vs Proposal B and restate your recommendation..."
            value={repInvestment}
            onChange={(e) => setRepInvestment(e.target.value)}
          />
          <Textarea
            label="4. Spreadsheet Calculations & Chart Takeaways"
            rows={2}
            disabled={isReadOnly}
            placeholder="Include key calculated formulas (=SUM, profit margin, payback) and chart trends..."
            value={repSpreadsheet}
            onChange={(e) => setRepSpreadsheet(e.target.value)}
          />
          <Textarea
            label="5. Business Recommendations"
            rows={2}
            disabled={isReadOnly}
            placeholder="Provide clear next steps for logistics cost controls, billing QA, and capital execution..."
            value={repRecommendations}
            onChange={(e) => setRepRecommendations(e.target.value)}
          />

          <div className="flex justify-end">
            <Button
              size="sm"
              variant="primary"
              disabled={isReadOnly}
              onClick={handleSubmitFinalReport}
            >
              Submit Combined Final Report
            </Button>
          </div>
        </div>
      )}

      {tab === 'review' && (
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                16:15 Management Review — Risk Defense
              </h4>
              <p className="text-xs text-slate-600">
                Sarah Mitchell asks about the biggest risk associated with your chosen investment:{' '}
                <span className="font-semibold text-slate-900">
                  {chosenCode === 'A' ? A.name : B.name}
                </span>
                .
              </p>
            </div>
            {workspace.managementReviewAnsweredAt && (
              <Badge tone="success">
                Submitted {workspace.managementReviewAnsweredAt}
              </Badge>
            )}
          </div>

          <Alert tone="info" title="Context from Your Earlier Analysis">
            {workspace.investmentRecommendation
              ? `You selected Proposal ${workspace.investmentRecommendation.selectedProposal}. Ground your answer in your documented risk & downside analysis (${chosenCode === 'A' ? A.potentialDownside : B.potentialDownside}).`
              : 'Complete your Proposal A vs B recommendation first so your risk response aligns directly with your selected option.'}
          </Alert>

          <Textarea
            label={`Biggest Risk & Mitigation for Proposal ${chosenCode}`}
            rows={4}
            disabled={isReadOnly}
            placeholder="Explain the single largest risk of your chosen investment based on your analysis and how management should monitor or mitigate it..."
            value={reviewAnswer}
            onChange={(e) => setReviewAnswer(e.target.value)}
          />

          <div className="flex justify-end">
            <Button
              size="sm"
              variant="primary"
              disabled={isReadOnly}
              onClick={handleSubmitReview}
            >
              Submit Management Review Response
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
