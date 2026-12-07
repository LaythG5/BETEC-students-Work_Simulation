import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Save, Table } from 'lucide-react';
import { Alert, Badge, Button, EmptyState, Tabs, useToastStore } from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { ClockService, useSimulationStore } from '../../core';
import { useBusinessWorkspaceStore } from '../businessWorkspaceStore';
import { evaluateWorksheetCells, formatCellRef } from '../formulaEngine';
import { SpreadsheetNumberFormat } from '../types';

function formatDisplayValue(
  val: number | string,
  format?: SpreadsheetNumberFormat,
): string {
  if (typeof val === 'string') return val;
  if (!Number.isFinite(val)) return '#ERROR!';
  switch (format) {
    case 'currency':
      return `JOD ${val.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })}`;
    case 'percent':
      return `${(val * 100).toFixed(1)}%`;
    case 'number':
      return val.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
    default:
      return String(Math.round(val * 100) / 100);
  }
}

/**
 * Interactive Business Spreadsheet application with editable cells, formula bar,
 * safe formula engine (SUM, AVERAGE, MIN, MAX, arithmetic, %, cell refs),
 * automatic recalculation, number formatting, live SVG chart, and persistent Save.
 */
export function BusinessSpreadsheetApp({ notify }: SimulationAppComponentProps) {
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
  const setActiveSheet = useBusinessWorkspaceStore(
    (state) => state.setActiveSheet,
  );
  const updateSpreadsheetCell = useBusinessWorkspaceStore(
    (state) => state.updateSpreadsheetCell,
  );
  const setCellFormat = useBusinessWorkspaceStore((state) => state.setCellFormat);
  const markSpreadsheetSaved = useBusinessWorkspaceStore(
    (state) => state.markSpreadsheetSaved,
  );

  const [selectedCell, setSelectedCell] = useState<string>('B6');
  const [formulaDraft, setFormulaDraft] = useState<string>('');
  const [showChart, setShowChart] = useState(true);

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  const activeSheet = useMemo(() => {
    if (!workspace) return undefined;
    return (
      workspace.sheets.find((s) => s.id === workspace.activeSheetId) ??
      workspace.sheets[0]
    );
  }, [workspace]);

  const evaluatedCells = useMemo(() => {
    if (!activeSheet) return {};
    return evaluateWorksheetCells(activeSheet.cells);
  }, [activeSheet]);

  useEffect(() => {
    if (!activeSheet) return;
    setFormulaDraft(activeSheet.cells[selectedCell]?.raw ?? '');
  }, [activeSheet, selectedCell]);

  // Derive live SVG bar chart points from active worksheet (must run before early return)
  const chartBars = useMemo(() => {
    if (!activeSheet) return [];
    const getNum = (ref: string) => {
      const v = evaluatedCells[ref]?.value;
      return typeof v === 'number' && Number.isFinite(v) ? v : 0;
    };

    if (activeSheet.id === 'sheet-financials') {
      return [
        { label: 'Oct Revenue', value: getNum('B6'), color: '#1d4ed8' },
        { label: 'Oct Expenses', value: getNum('B13'), color: '#d97706' },
        { label: 'Oct Net Profit', value: getNum('B15'), color: '#059669' },
        { label: 'Sep Net Profit', value: getNum('C15'), color: '#64748b' },
      ];
    }
    if (activeSheet.id === 'sheet-investments') {
      return [
        { label: 'Prop A Return/yr', value: getNum('B4'), color: '#1d4ed8' },
        { label: 'Prop B Return/yr', value: getNum('C4'), color: '#059669' },
      ];
    }
    return [
      { label: 'PO Total', value: getNum('D3'), color: '#1d4ed8' },
      { label: 'Invoice Total', value: getNum('D4'), color: '#dc2626' },
      { label: 'Variance', value: getNum('D5'), color: '#d97706' },
    ];
  }, [activeSheet, evaluatedCells]);

  if (!activeState || !workspace || !activeSheet) {
    return (
      <div className="p-6">
        <EmptyState
          title="Spreadsheet unavailable"
          description="Launch a Business WORKSIM session to edit financial models."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  const clockLabel = ClockService.formatClockDisplay(
    activeState.simulatedCurrentTime,
  );

  const activeCellDef = activeSheet.cells[selectedCell];
  const activeEval = evaluatedCells[selectedCell];

  function commitFormulaDraft(targetRef: string, rawVal: string) {
    if (!activeSheet || isReadOnly) return;
    updateSpreadsheetCell(activeSheet.id, targetRef, rawVal);
  }

  function handleSaveWorkbook() {
    if (isReadOnly) return;
    markSpreadsheetSaved(clockLabel);
    recordWorkspaceAction(user, {
      appId: 'app-bus-spreadsheet',
      actionKey: 'save:spreadsheet',
      artifactType: 'document',
      summary: `Spreadsheet saved (${activeSheet?.name}, ${workspace?.spreadsheetEditCount ?? 0} cell edit(s) recorded).`,
      sourceTaskId: 'tsk-bus-001',
      criteriaPoints: { 'crit-bus-sheet': 10 },
    });
    notify({
      title: 'Spreadsheet Saved',
      message: `Workbook snapshot preserved at ${clockLabel}.`,
      tone: 'success',
    });
    pushToast({
      title: 'Workbook Saved',
      description: 'Formulas and edits recorded to simulation evidence.',
      tone: 'success',
    });
  }

  const maxBar = Math.max(1, ...chartBars.map((b) => Math.abs(b.value)));

  return (
    <div className="p-4 sm:p-5 space-y-4">
      {/* Header & Save */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Table className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Nexa Spreadsheet Workspace</span>
          </h3>
          <p className="text-xs text-slate-500 tabular-nums">
            Safe formula parser: SUM, AVERAGE, MIN, MAX, +, -, *, /, %, cell refs · {workspace.spreadsheetEditCount} edit(s)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {workspace.spreadsheetSavedAt && (
            <Badge tone="success">Saved {workspace.spreadsheetSavedAt}</Badge>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowChart((prev) => !prev)}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showChart ? 'Hide Chart' : 'Show Chart'}</span>
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={isReadOnly}
            onClick={handleSaveWorkbook}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save State</span>
          </Button>
        </div>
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
            ? 'Resume the simulation to edit spreadsheet formulas or save workbook snapshots.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Spreadsheet formulas and values are locked for assessment review.'}
        </Alert>
      )}

      {/* Sheet Tabs */}
      <Tabs
        ariaLabel="Spreadsheet worksheets"
        activeId={activeSheet.id}
        onChange={(nextId) => {
          setActiveSheet(nextId);
          setSelectedCell('B3');
        }}
        items={workspace.sheets.map((s) => ({ id: s.id, label: s.name }))}
      />

      {/* Formula Bar & Number Formatting */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
        <span className="font-mono text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded px-2.5 py-1.5 min-w-[44px] text-center">
          {selectedCell}
        </span>

        <input
          aria-label="Formula bar"
          type="text"
          disabled={isReadOnly}
          value={formulaDraft}
          onChange={(e) => setFormulaDraft(e.target.value)}
          onBlur={() => commitFormulaDraft(selectedCell, formulaDraft)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitFormulaDraft(selectedCell, formulaDraft);
            }
          }}
          placeholder="Enter value or formula e.g. =SUM(B3:B5)"
          className="flex-1 min-w-[200px] px-3 py-1.5 font-mono text-xs bg-white border border-slate-300 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-500"
        />

        <Button
          size="sm"
          variant="outline"
          disabled={isReadOnly}
          onClick={() => commitFormulaDraft(selectedCell, formulaDraft)}
        >
          Apply
        </Button>

        <select
          aria-label="Cell number format"
          value={activeCellDef?.format ?? 'text'}
          disabled={isReadOnly}
          onChange={(e) =>
            setCellFormat(
              activeSheet.id,
              selectedCell,
              e.target.value as SpreadsheetNumberFormat,
            )
          }
          className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded disabled:bg-slate-100 disabled:text-slate-500"
        >
          <option value="text">Format: Auto</option>
          <option value="currency">Currency (JOD)</option>
          <option value="percent">Percent (%)</option>
          <option value="number">Number</option>
        </select>

        {activeEval?.error && (
          <Badge tone="danger">{activeEval.error}</Badge>
        )}
      </div>

      {/* Interactive Cell Grid */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="w-10 px-2 py-1.5 text-center font-mono text-[11px] text-slate-500 border-r border-slate-200">
                #
              </th>
              {Array.from({ length: activeSheet.cols }).map((_, colIdx) => {
                const colLetter = formatCellRef(colIdx, 0).replace(/\d+/, '');
                return (
                  <th
                    key={colLetter}
                    className="px-3 py-1.5 text-left font-mono text-[11px] font-semibold text-slate-600 border-r border-slate-200 last:border-r-0 min-w-[130px]"
                  >
                    {colLetter}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: activeSheet.rows }).map((_, rowIdx) => (
              <tr
                key={rowIdx}
                className="border-b border-slate-200 last:border-b-0"
              >
                <td className="px-2 py-1.5 text-center font-mono text-[11px] text-slate-500 bg-slate-50 border-r border-slate-200 tabular-nums">
                  {rowIdx + 1}
                </td>
                {Array.from({ length: activeSheet.cols }).map((__, colIdx) => {
                  const ref = formatCellRef(colIdx, rowIdx);
                  const cell = activeSheet.cells[ref];
                  const evaluated = evaluatedCells[ref];
                  const isSelected = selectedCell === ref;
                  const display = evaluated
                    ? formatDisplayValue(evaluated.value, cell?.format)
                    : '';
                  const isNumeric = typeof evaluated?.value === 'number';

                  return (
                    <td
                      key={ref}
                      className={`p-0 border-r border-slate-200 last:border-r-0 ${
                        isSelected ? 'ring-2 ring-inset ring-blue-600 bg-blue-50/40' : ''
                      }`}
                    >
                      <button
                        type="button"
                        aria-label={`Cell ${ref}`}
                        onClick={() => setSelectedCell(ref)}
                        className={`w-full px-2.5 py-1.5 text-xs min-h-[30px] cursor-pointer ${
                          isNumeric
                            ? 'text-right font-mono tabular-nums text-slate-900'
                            : 'text-left text-slate-800'
                        } ${evaluated?.error ? 'text-rose-700 font-bold' : ''}`}
                      >
                        {display}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Live Chart Reflecting Spreadsheet Values */}
      {showChart && (
        <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900">
              Live Worksheet Chart — {activeSheet.name} (JOD)
            </h4>
            <span className="text-[11px] text-slate-500">
              Updates dynamically from cell formulas
            </span>
          </div>

          <div className="space-y-2.5">
            {chartBars.map((bar) => {
              const widthPct = Math.max(
                4,
                Math.round((Math.abs(bar.value) / maxBar) * 100),
              );
              return (
                <div key={bar.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {bar.label}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      JOD {bar.value.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full rounded transition-all"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: bar.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
