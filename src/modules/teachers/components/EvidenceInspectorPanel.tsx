import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  Mail,
  Network,
  Server,
  Ticket,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  DataTable,
  EmptyState,
  Tabs,
} from '@/src/components/ui';
import {
  ReadOnlySpreadsheetSheetView,
  SessionEvidenceBundle,
} from '@/src/modules/evidence';
import { ClockService } from '@/src/modules/simulations/core';
import { SimulationTrack } from '@/src/types';

export interface EvidenceInspectorPanelProps {
  readonly bundle: SessionEvidenceBundle;
  readonly evidenceInspected: boolean;
  readonly onInspectEvidence: (sectionLabel: string) => void;
}

function formatCellDisplay(value: number | string): string {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  return value || '—';
}

function ReadOnlySheetPreview({
  sheet,
}: {
  readonly sheet: ReadOnlySpreadsheetSheetView;
}) {
  const cellEntries = Object.values(sheet.cells);
  const formulaCells = cellEntries.filter((c) => c.isFormula);

  const colLetters = Array.from({ length: sheet.cols }, (_, idx) =>
    String.fromCharCode(65 + idx),
  );
  const rowIndices = Array.from({ length: sheet.rows }, (_, idx) => idx + 1);

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span className="text-xs font-bold text-slate-900">{sheet.name}</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
          <span>{sheet.formulaCount} formula(s)</span>
          <span>·</span>
          <span className={sheet.errorCount > 0 ? 'text-rose-700 font-semibold' : ''}>
            {sheet.errorCount} error(s)
          </span>
        </div>
      </div>

      {/* Read-only Grid showing Evaluated Value + Formula indicator */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <th className="w-10 py-1.5 px-2 border-r border-slate-200 text-center font-mono">
                #
              </th>
              {colLetters.map((col) => (
                <th
                  key={col}
                  className="py-1.5 px-2.5 border-r border-slate-200 last:border-r-0 text-left font-mono font-semibold"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rowIndices.map((rowNum) => (
              <tr key={rowNum}>
                <td className="py-1.5 px-2 bg-slate-50 border-r border-slate-200 text-center font-mono text-slate-500">
                  {rowNum}
                </td>
                {colLetters.map((col) => {
                  const ref = `${col}${rowNum}`;
                  const cell = sheet.cells[ref];
                  return (
                    <td
                      key={ref}
                      className="py-1.5 px-2.5 border-r border-slate-200 last:border-r-0 align-top"
                    >
                      {cell ? (
                        <div>
                          <div
                            className={`font-mono tabular-nums ${
                              cell.error
                                ? 'text-rose-700 font-semibold'
                                : cell.isFormula
                                  ? 'text-blue-800 font-semibold'
                                  : 'text-slate-900'
                            }`}
                          >
                            {cell.error
                              ? `#ERR (${cell.error})`
                              : formatCellDisplay(cell.evaluatedValue)}
                          </div>
                          {cell.isFormula && (
                            <div className="mt-0.5 font-mono text-[10px] text-slate-500 truncate max-w-[160px]" title={cell.raw}>
                              {cell.raw}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Explicit Formula Ledger */}
      {formulaCells.length > 0 && (
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Recorded Cell Formulas & Evaluated Outputs
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-mono">
            {formulaCells.map((cell) => (
              <div
                key={cell.cellRef}
                className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-2.5 py-1"
              >
                <span className="text-slate-800 truncate">
                  <strong className="text-slate-900">{cell.cellRef}:</strong>{' '}
                  {cell.raw}
                </span>
                <span className="text-blue-700 font-semibold shrink-0 tabular-nums">
                  = {cell.error ? cell.error : formatCellDisplay(cell.evaluatedValue)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Read-only instructor evidence inspection workbench covering both IT WORKSIM
 * and Business WORKSIM artifacts, formulas, communications, and timelines.
 */
export function EvidenceInspectorPanel({
  bundle,
  evidenceInspected,
  onInspectEvidence,
}: EvidenceInspectorPanelProps) {
  const [activeTab, setActiveTab] = useState<string>(
    bundle.track === SimulationTrack.IT ? 'it-tickets' : 'bus-sheets',
  );

  const tabs = useMemo(() => {
    if (bundle.track === SimulationTrack.IT) {
      return [
        {
          id: 'it-tickets',
          label: `Help Desk (${bundle.itEvidence?.tickets.length ?? 0})`,
        },
        {
          id: 'it-mail',
          label: `Mail (${bundle.itEvidence?.messages.length ?? 0})`,
        },
        {
          id: 'it-infra',
          label: 'Devices, Network & KB',
        },
        {
          id: 'it-report',
          label: 'Final Report',
        },
        {
          id: 'timeline',
          label: `Action Timeline (${bundle.actionTimeline.length})`,
        },
      ];
    }

    return [
      {
        id: 'bus-sheets',
        label: `Spreadsheets (${bundle.businessEvidence?.sheets.length ?? 0})`,
      },
      {
        id: 'bus-analysis',
        label: 'Financial & Decision Analysis',
      },
      {
        id: 'bus-mail',
        label: `Mail (${bundle.businessEvidence?.messages.length ?? 0})`,
      },
      {
        id: 'bus-report',
        label: 'Final Report',
      },
      {
        id: 'timeline',
        label: `Action Timeline (${bundle.actionTimeline.length})`,
      },
    ];
  }, [bundle]);

  function handleTabChange(nextId: string) {
    setActiveTab(nextId);
    const label = tabs.find((t) => t.id === nextId)?.label ?? nextId;
    onInspectEvidence(label);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs">
          <Lock className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
          <span className="text-slate-700">
            <strong className="text-slate-900">Read-Only Evidence View</strong>{' '}
            · Original student actions, formulas, and submissions are immutable.
          </span>
        </div>

        <div className="flex items-center gap-2">
          {evidenceInspected ? (
            <Badge tone="success">
              <CheckCircle2 className="h-3 w-3 mr-1" aria-hidden="true" />
              Evidence Inspected
            </Badge>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onInspectEvidence('Full Evidence Summary')}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Confirm Evidence Inspected</span>
            </Button>
          )}
        </div>
      </div>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={handleTabChange}
        ariaLabel="Student evidence categories"
      />

      {/* IT WORKSIM Tabs */}
      {bundle.track === SimulationTrack.IT && activeTab === 'it-tickets' && (
        <div className="space-y-3">
          {!bundle.itEvidence || bundle.itEvidence.tickets.length === 0 ? (
            <EmptyState
              icon={<Ticket className="h-5 w-5" aria-hidden="true" />}
              title="No workspace tickets captured"
              description={
                bundle.source === 'seed'
                  ? 'Baseline seed session evidence records are shown in the Action Timeline.'
                  : 'No Help Desk tickets were modified during this session.'
              }
            />
          ) : (
            bundle.itEvidence.tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">
                      {ticket.code}
                    </span>
                    <span className="font-semibold text-sm text-slate-900">
                      {ticket.subject}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone="neutral">{ticket.priority}</Badge>
                    <Badge
                      tone={
                        ticket.status === 'resolved'
                          ? 'success'
                          : ticket.status === 'escalated'
                            ? 'info'
                            : 'warning'
                      }
                    >
                      {ticket.status}
                    </Badge>
                  </div>
                </div>

                <p className="text-slate-600">
                  Reported at: <span className="font-mono">{ticket.reportedAt}</span>
                  {ticket.deviceId && (
                    <>
                      {' '}
                      · Device: <span className="font-mono">{ticket.deviceId}</span>
                    </>
                  )}
                </p>
                <p className="text-slate-700 leading-relaxed">
                  {ticket.description}
                </p>

                {ticket.completedDiagnosticIds.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                    <p className="font-semibold text-slate-800 mb-1">
                      Diagnostic Actions Recorded ({ticket.completedDiagnosticIds.length}):
                    </p>
                    <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                      {ticket.completedDiagnosticIds.map((diagId) => {
                        const found = ticket.availableDiagnostics.find(
                          (d) => d.id === diagId,
                        );
                        return (
                          <li key={diagId}>
                            {found ? `${found.label} — ${found.finding}` : diagId}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {ticket.diagnosticNotes && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800">
                    <span className="font-semibold">Diagnostic Notes:</span>{' '}
                    {ticket.diagnosticNotes}
                  </div>
                )}

                {ticket.resolutionNotes && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-emerald-950">
                    <span className="font-semibold">Resolution Notes:</span>{' '}
                    {ticket.resolutionNotes}
                  </div>
                )}

                {ticket.escalationReason && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 text-blue-950">
                    <span className="font-semibold">
                      Escalated to {ticket.escalatedTo ?? 'Tier 2'}:
                    </span>{' '}
                    {ticket.escalationReason}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {bundle.track === SimulationTrack.IT && activeTab === 'it-mail' && (
        <div className="space-y-2.5">
          {!bundle.itEvidence || bundle.itEvidence.messages.length === 0 ? (
            <EmptyState
              icon={<Mail className="h-5 w-5" aria-hidden="true" />}
              title="No mail messages recorded"
              description="Student workplace communications appear here once sent."
            />
          ) : (
            bundle.itEvidence.messages.map((msg) => (
              <div
                key={msg.id}
                className="border border-slate-200 rounded-xl p-3.5 bg-white text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {msg.subject}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge tone={msg.folder === 'sent' ? 'info' : 'neutral'}>
                      {msg.folder === 'sent' ? 'Student Sent' : 'Received'}
                    </Badge>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {msg.simulatedTimestamp}
                    </span>
                  </div>
                </div>
                <p className="text-slate-500">
                  From: {msg.senderName} &lt;{msg.senderEmail}&gt; · To:{' '}
                  {msg.recipientName} &lt;{msg.recipientEmail}&gt;
                </p>
                <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                  {msg.body}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {bundle.track === SimulationTrack.IT && activeTab === 'it-infra' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Network className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Probed Network Diagnostics</span>
            </h4>
            {!bundle.itEvidence ||
            bundle.itEvidence.probedNetworkNodes.length === 0 ? (
              <p className="text-slate-500">No network nodes probed.</p>
            ) : (
              <ul className="space-y-2">
                {bundle.itEvidence.probedNetworkNodes.map((node) => (
                  <li
                    key={node.id}
                    className="bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                  >
                    <p className="font-semibold text-slate-900">{node.name}</p>
                    <p className="mt-1 font-mono text-slate-700">{node.output}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Server className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <span>Policies, KB & Device States</span>
            </h4>
            {bundle.itEvidence ? (
              <>
                <p className="text-slate-700">
                  <span className="font-semibold">Onboarding Acknowledged:</span>{' '}
                  {bundle.itEvidence.onboardingAcknowledged ? 'Yes' : 'No'}
                </p>
                <p className="text-slate-700">
                  <span className="font-semibold">Software Policy Handling:</span>{' '}
                  {bundle.itEvidence.softwareRequestOutcome ?? 'Not completed'}
                </p>
                <div>
                  <p className="font-semibold text-slate-800 mb-1">
                    KB Articles Consulted ({bundle.itEvidence.readKbArticles.length}):
                  </p>
                  {bundle.itEvidence.readKbArticles.length === 0 ? (
                    <p className="text-slate-500">None consulted.</p>
                  ) : (
                    <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                      {bundle.itEvidence.readKbArticles.map((kb) => (
                        <li key={kb.id}>
                          {kb.title} ({kb.category})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            ) : (
              <p className="text-slate-500">No device records available.</p>
            )}
          </div>
        </div>
      )}

      {bundle.track === SimulationTrack.IT && activeTab === 'it-report' && (
        <div className="border border-slate-200 rounded-xl p-4 bg-white text-xs space-y-2.5">
          <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
            <FileText className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Final IT Shift Summary Report</span>
          </h4>
          {bundle.itEvidence?.finalReport ? (
            <div className="space-y-2">
              {bundle.itEvidence.finalReport.submittedAt && (
                <p className="text-slate-500">
                  Submitted at{' '}
                  <span className="font-mono">
                    {bundle.itEvidence.finalReport.submittedAt}
                  </span>
                </p>
              )}
              <p className="text-slate-700 font-mono tabular-nums">
                Handled: {bundle.itEvidence.finalReport.totalTicketsHandled} ·
                Resolved: {bundle.itEvidence.finalReport.resolvedTickets} ·
                Escalated: {bundle.itEvidence.finalReport.escalatedTickets} ·
                Open: {bundle.itEvidence.finalReport.openTickets}
              </p>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {bundle.itEvidence.finalReport.keyDiagnosticFindings}
              </p>
              <p className="text-slate-700">
                <span className="font-semibold">Remaining Risks:</span>{' '}
                {bundle.itEvidence.finalReport.remainingRisks}
              </p>
              <p className="text-slate-700">
                <span className="font-semibold">Follow-Up Recommendations:</span>{' '}
                {bundle.itEvidence.finalReport.recommendations}
              </p>
            </div>
          ) : (
            <p className="text-slate-500">
              No final IT shift summary report was submitted for this session.
            </p>
          )}
        </div>
      )}

      {/* Business WORKSIM Tabs */}
      {bundle.track === SimulationTrack.Business &&
        activeTab === 'bus-sheets' && (
          <div className="space-y-4">
            {!bundle.businessEvidence ||
            bundle.businessEvidence.sheets.length === 0 ? (
              <EmptyState
                icon={<FileSpreadsheet className="h-5 w-5" aria-hidden="true" />}
                title="No spreadsheet workbook captured"
                description={
                  bundle.source === 'seed'
                    ? 'Baseline seed session evidence records are listed in the Action Timeline.'
                    : 'No spreadsheet edits were recorded.'
                }
              />
            ) : (
              <>
                <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                  <span>
                    Total Edits Recorded:{' '}
                    <strong className="font-mono text-slate-900">
                      {bundle.businessEvidence.spreadsheetEditCount}
                    </strong>
                  </span>
                  {bundle.businessEvidence.spreadsheetSavedAt && (
                    <>
                      <span>·</span>
                      <span>
                        Last Saved:{' '}
                        <span className="font-mono">
                          {bundle.businessEvidence.spreadsheetSavedAt}
                        </span>
                      </span>
                    </>
                  )}
                </div>
                {bundle.businessEvidence.sheets.map((sheet) => (
                  <ReadOnlySheetPreview key={sheet.id} sheet={sheet} />
                ))}
              </>
            )}
          </div>
        )}

      {bundle.track === SimulationTrack.Business &&
        activeTab === 'bus-analysis' && (
          <div className="space-y-4 text-xs">
            {!bundle.businessEvidence ? (
              <EmptyState
                title="No financial analysis artifacts recorded"
                description="Financial calculations, invoice checks, and investment comparisons appear here."
              />
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {[
                    {
                      label: 'Revenue',
                      val: `${bundle.businessEvidence.financialSummary.revenueJod.toLocaleString()} JOD`,
                    },
                    {
                      label: 'Expenses',
                      val: `${bundle.businessEvidence.financialSummary.expensesJod.toLocaleString()} JOD`,
                    },
                    {
                      label: 'Net Profit',
                      val: `${bundle.businessEvidence.financialSummary.netProfitJod.toLocaleString()} JOD`,
                    },
                    {
                      label: 'Profit Margin',
                      val: `${bundle.businessEvidence.financialSummary.profitMarginPercent.toFixed(1)}%`,
                    },
                    {
                      label: 'Unusual Expense',
                      val: `${bundle.businessEvidence.financialSummary.unusualExpenseJod.toLocaleString()} JOD`,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="border border-slate-200 rounded-lg p-3 bg-white"
                    >
                      <p className="text-slate-500">{kpi.label}</p>
                      <p className="mt-1 font-mono font-bold text-slate-900 tabular-nums">
                        {kpi.val}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2">
                    <h4 className="font-bold text-slate-900">
                      Expense Anomaly & Invoice Investigation
                    </h4>
                    <p className="text-slate-700">
                      <span className="font-semibold">
                        Anomaly Investigated:
                      </span>{' '}
                      {bundle.businessEvidence.investigatedExpenseAnomaly
                        ? 'Yes'
                        : 'No'}
                    </p>
                    {bundle.businessEvidence.anomalyNotes && (
                      <p className="bg-slate-50 border border-slate-200 rounded p-2 text-slate-700">
                        {bundle.businessEvidence.anomalyNotes}
                      </p>
                    )}
                    {bundle.businessEvidence.invoiceInvestigation ? (
                      <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1">
                        <p className="font-semibold text-slate-900 font-mono tabular-nums">
                          PO: {bundle.businessEvidence.invoiceInvestigation.poUnits}{' '}
                          · Invoiced:{' '}
                          {bundle.businessEvidence.invoiceInvestigation.invoicedUnits}{' '}
                          · Dispatched:{' '}
                          {bundle.businessEvidence.invoiceInvestigation.dispatchedUnits}{' '}
                          · Variance:{' '}
                          {bundle.businessEvidence.invoiceInvestigation.discrepancyAmountJod.toLocaleString()}{' '}
                          JOD
                        </p>
                        <p className="text-slate-700">
                          {bundle.businessEvidence.invoiceInvestigation.summary}
                        </p>
                      </div>
                    ) : (
                      <p className="text-slate-500">
                        No invoice investigation submitted.
                      </p>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2">
                    <h4 className="font-bold text-slate-900">
                      Investment Comparison & Management Defense
                    </h4>
                    {bundle.businessEvidence.investmentRecommendation ? (
                      <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1">
                        <p className="font-semibold text-slate-900">
                          Recommended Proposal:{' '}
                          {
                            bundle.businessEvidence.investmentRecommendation
                              .selectedProposal
                          }{' '}
                          (Payback A:{' '}
                          {
                            bundle.businessEvidence.investmentRecommendation
                              .proposalAPaybackYears
                          }
                          y vs B:{' '}
                          {
                            bundle.businessEvidence.investmentRecommendation
                              .proposalBPaybackYears
                          }
                          y)
                        </p>
                        <p className="text-slate-700">
                          {
                            bundle.businessEvidence.investmentRecommendation
                              .expectedReturnComparison
                          }
                        </p>
                        <p className="text-slate-600">
                          {
                            bundle.businessEvidence.investmentRecommendation
                              .riskAndCashFlowAnalysis
                          }
                        </p>
                      </div>
                    ) : (
                      <p className="text-slate-500">
                        No investment proposal decision submitted.
                      </p>
                    )}

                    {bundle.businessEvidence.managementReviewAnswer && (
                      <div className="bg-blue-50 border border-blue-200 rounded p-2.5 space-y-1">
                        <p className="font-semibold text-blue-950">
                          Executive Q&A Response
                        </p>
                        <p className="text-blue-900">
                          {bundle.businessEvidence.managementReviewAnswer}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

      {bundle.track === SimulationTrack.Business && activeTab === 'bus-mail' && (
        <div className="space-y-2.5">
          {!bundle.businessEvidence ||
          bundle.businessEvidence.messages.length === 0 ? (
            <EmptyState
              icon={<Mail className="h-5 w-5" aria-hidden="true" />}
              title="No mail messages recorded"
              description="Student communications appear here once sent."
            />
          ) : (
            bundle.businessEvidence.messages.map((msg) => (
              <div
                key={msg.id}
                className="border border-slate-200 rounded-xl p-3.5 bg-white text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {msg.subject}
                  </span>
                  <div className="flex items-center gap-2">
                    {msg.confidentialLeakMatched.length > 0 && (
                      <Badge tone="danger">
                        <AlertTriangle className="h-3 w-3 mr-1" aria-hidden="true" />
                        Confidential Leak ({msg.confidentialLeakMatched.join(', ')})
                      </Badge>
                    )}
                    <Badge tone={msg.folder === 'sent' ? 'info' : 'neutral'}>
                      {msg.folder === 'sent' ? 'Student Sent' : 'Received'}
                    </Badge>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {msg.simulatedTimestamp}
                    </span>
                  </div>
                </div>
                <p className="text-slate-500">
                  From: {msg.senderName} &lt;{msg.senderEmail}&gt; · To:{' '}
                  {msg.recipientName} &lt;{msg.recipientEmail}&gt;
                </p>
                <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                  {msg.body}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {bundle.track === SimulationTrack.Business &&
        activeTab === 'bus-report' && (
          <div className="border border-slate-200 rounded-xl p-4 bg-white text-xs space-y-2.5">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Final Business Executive Report</span>
            </h4>
            {bundle.businessEvidence?.finalReport ? (
              <div className="space-y-2">
                <p className="text-slate-500">
                  Submitted at{' '}
                  <span className="font-mono">
                    {bundle.businessEvidence.finalReport.submittedAt}
                  </span>
                </p>
                <div>
                  <p className="font-semibold text-slate-900">
                    Financial Analysis Summary
                  </p>
                  <p className="mt-0.5 text-slate-700 whitespace-pre-line">
                    {bundle.businessEvidence.finalReport.financialAnalysisSummary}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">
                    Invoice Investigation Summary
                  </p>
                  <p className="mt-0.5 text-slate-700 whitespace-pre-line">
                    {bundle.businessEvidence.finalReport.invoiceInvestigationSummary}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">
                    Investment Decision Summary
                  </p>
                  <p className="mt-0.5 text-slate-700 whitespace-pre-line">
                    {bundle.businessEvidence.finalReport.investmentComparisonSummary}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">
                    Recommendations
                  </p>
                  <p className="mt-0.5 text-slate-700 whitespace-pre-line">
                    {bundle.businessEvidence.finalReport.recommendations}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-slate-500">
                No final business report was submitted for this session.
              </p>
            )}
          </div>
        )}

      {/* Action Timeline & Captured Engine Evidence */}
      {activeTab === 'timeline' && (
        <div className="space-y-4">
          {bundle.engineEvidence.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <ClipboardList className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>
                  Recorded Evidence Artifacts ({bundle.engineEvidence.length})
                </span>
              </h4>
              <DataTable
                rows={[...bundle.engineEvidence]}
                getRowKey={(r) => r.id}
                columns={[
                  {
                    key: 'type',
                    header: 'Artifact',
                    render: (r) => <Badge tone="neutral">{r.artifactType}</Badge>,
                  },
                  {
                    key: 'summary',
                    header: 'Evidence Summary',
                    render: (r) => (
                      <span className="text-xs text-slate-800">{r.summary}</span>
                    ),
                  },
                  {
                    key: 'time',
                    header: 'Sim Time',
                    align: 'right',
                    render: (r) => (
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {ClockService.formatClockDisplay(r.simulatedTimestamp)}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          )}

          {bundle.actionTimeline.length > 0 ? (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900">
                Chronological Simulation Action Log ({bundle.actionTimeline.length})
              </h4>
              <DataTable
                rows={[...bundle.actionTimeline].reverse()}
                getRowKey={(r) => r.id}
                columns={[
                  {
                    key: 'kind',
                    header: 'Event',
                    render: (r) => <Badge tone="neutral">{r.kind}</Badge>,
                  },
                  {
                    key: 'summary',
                    header: 'Recorded Action',
                    render: (r) => (
                      <span className="text-xs text-slate-800">{r.summary}</span>
                    ),
                  },
                  {
                    key: 'time',
                    header: 'Sim Time',
                    align: 'right',
                    render: (r) => (
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {ClockService.formatClockDisplay(r.simulatedTimestamp)}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          ) : (
            <Alert tone="info" title="No Timeline Events">
              No chronological action timeline events were logged for this session.
            </Alert>
          )}
        </div>
      )}
    </div>
  );
}
