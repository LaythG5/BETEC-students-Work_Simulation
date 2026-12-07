import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, Lock, Scale } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  Tabs,
  Textarea,
  useToastStore,
} from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { ClockService, useSimulationStore } from '../../core';
import { validateInvoiceInvestigation } from '../businessRules';
import { INITIAL_BUSINESS_FILES } from '../businessSeedData';
import { useBusinessWorkspaceStore } from '../businessWorkspaceStore';

type FilesTab = 'documents' | 'reconcile';

/**
 * Business Files application presenting all 9 fictional business documents
 * plus an interactive PO vs Invoice vs Internal Record comparison tool for BUS-002.
 */
export function BusinessFilesApp({ notify }: SimulationAppComponentProps) {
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
  const markFileOpened = useBusinessWorkspaceStore(
    (state) => state.markFileOpened,
  );
  const recordInvoiceInvestigation = useBusinessWorkspaceStore(
    (state) => state.recordInvoiceInvestigation,
  );

  const [tab, setTab] = useState<FilesTab>('documents');
  const [selectedFileId, setSelectedFileId] = useState(
    INITIAL_BUSINESS_FILES[0]?.id ?? '',
  );
  const [poUnits, setPoUnits] = useState(10);
  const [invoicedUnits, setInvoicedUnits] = useState(12);
  const [dispatchedUnits, setDispatchedUnits] = useState(10);
  const [discrepancyJod, setDiscrepancyJod] = useState(1700);
  const [invSummary, setInvSummary] = useState('');
  const [invErrors, setInvErrors] = useState<readonly string[]>([]);

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  const selectedFile = useMemo(
    () =>
      INITIAL_BUSINESS_FILES.find((f) => f.id === selectedFileId) ??
      INITIAL_BUSINESS_FILES[0],
    [selectedFileId],
  );

  useEffect(() => {
    if (
      activeState?.status === SimulationStatus.InProgress &&
      selectedFile &&
      workspace &&
      !workspace.openedFileIds.includes(selectedFile.id)
    ) {
      markFileOpened(selectedFile.id);
    }
  }, [activeState?.status, selectedFile, workspace, markFileOpened]);

  useEffect(() => {
    if (workspace?.invoiceInvestigation) {
      setPoUnits(workspace.invoiceInvestigation.poUnits);
      setInvoicedUnits(workspace.invoiceInvestigation.invoicedUnits);
      setDispatchedUnits(workspace.invoiceInvestigation.dispatchedUnits);
      setDiscrepancyJod(workspace.invoiceInvestigation.discrepancyAmountJod);
      setInvSummary(workspace.invoiceInvestigation.summary);
    }
  }, [workspace?.invoiceInvestigation]);

  if (!activeState || !workspace) {
    return (
      <div className="p-6">
        <EmptyState
          title="Files unavailable"
          description="Launch a Business WORKSIM shift to browse business records."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  const clockLabel = ClockService.formatClockDisplay(
    activeState.simulatedCurrentTime,
  );

  function handleRecordInvestigation() {
    const draft = {
      poUnits,
      invoicedUnits,
      dispatchedUnits,
      discrepancyAmountJod: discrepancyJod,
      summary: invSummary.trim(),
      verifiedBeforePromising: true,
    };

    const check = validateInvoiceInvestigation(draft);
    if (!check.valid) {
      setInvErrors(check.errors);
      return;
    }

    setInvErrors([]);
    recordInvoiceInvestigation({
      ...draft,
      avoidedInternalLeak: true,
      recordedAt: clockLabel,
    });

    recordWorkspaceAction(user, {
      appId: 'app-bus-files',
      actionKey: 'investigate:invoice-discrepancy',
      artifactType: 'decision',
      summary: `BUS-002 Investigation Recorded: Verified PO (${poUnits} units) vs Invoice (${invoicedUnits} units) and Internal Dispatch (${dispatchedUnits} units) = JOD ${discrepancyJod.toLocaleString('en-US')} overbilling.`,
      sourceTaskId: 'tsk-bus-002',
      criteriaPoints: { 'crit-bus-dec': 5 },
    });

    notify({
      title: 'Invoice Discrepancy Recorded',
      message: 'Verified discrepancy prior to client communication.',
      tone: 'success',
    });
    pushToast({
      title: 'Investigation Saved',
      description: 'Now reply professionally to Daniel in Business Mail without sharing internal cost/margin.',
      tone: 'info',
    });
  }

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileText className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Nexa Business Documents</span>
          </h3>
          <p className="text-xs text-slate-500">
            {INITIAL_BUSINESS_FILES.length} documents available ·{' '}
            {workspace.openedFileIds.length} reviewed
          </p>
        </div>

        <Tabs
          ariaLabel="Files sections"
          activeId={tab}
          onChange={setTab}
          items={[
            { id: 'documents', label: 'Document Library', count: INITIAL_BUSINESS_FILES.length },
            { id: 'reconcile', label: 'Invoice Reconciliation' },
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
            ? 'Resume the simulation to submit invoice reconciliation findings.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Business documents remain viewable; reconciliation submissions are locked.'}
        </Alert>
      )}

      {tab === 'documents' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
            {INITIAL_BUSINESS_FILES.map((doc) => {
              const opened = workspace.openedFileIds.includes(doc.id);
              const active = selectedFile?.id === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setSelectedFileId(doc.id);
                    if (!isReadOnly) {
                      markFileOpened(doc.id);
                    }
                  }}
                  className={`w-full text-left p-3 transition-colors cursor-pointer ${
                    active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-blue-700">
                      {doc.category}
                    </span>
                    <div className="flex items-center gap-1">
                      {doc.confidential && (
                        <Badge tone="danger">Confidential</Badge>
                      )}
                      {opened && <Badge tone="success">Viewed</Badge>}
                    </div>
                  </div>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {doc.title}
                  </p>
                  <p className="text-[11px] text-slate-500">{doc.periodOrRef}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {selectedFile && (
              <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-4">
                <div className="border-b border-slate-200 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-blue-700">
                      {selectedFile.periodOrRef}
                    </span>
                    {selectedFile.confidential && (
                      <Badge tone="danger">Internal Confidential Only</Badge>
                    )}
                  </div>
                  <h4 className="mt-1 text-sm font-bold text-slate-900">
                    {selectedFile.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600">
                    {selectedFile.summary}
                  </p>
                </div>

                {selectedFile.confidential && (
                  <Alert tone="warning" title="Confidentiality Notice">
                    <div className="flex items-start gap-2 text-xs">
                      <Lock className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Do NOT disclose internal unit cost (JOD 510), internal gross margin (40%), or internal ledger lines in external client emails.
                      </span>
                    </div>
                  </Alert>
                )}

                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  {selectedFile.lineItems.map((item) => (
                    <div
                      key={item.label}
                      className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{item.label}</p>
                        {item.note && (
                          <p className="text-[11px] text-amber-800">{item.note}</p>
                        )}
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>

                {selectedFile.footnotes && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    {selectedFile.footnotes}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Scale className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>BUS-002 Purchase Order vs Invoice Investigation</span>
              </h4>
              <p className="text-xs text-slate-600">
                Verify quantities across PO-2026-418, INV-2026-889, and IFR-2026-418 before replying to Daniel.
              </p>
            </div>
            {workspace.invoiceInvestigation && (
              <Badge tone="success">
                Recorded {workspace.invoiceInvestigation.recordedAt}
              </Badge>
            )}
          </div>

          {invErrors.length > 0 && (
            <Alert tone="error" title="Verify reconciliation figures">
              <ul className="list-disc pl-4 text-xs space-y-1">
                {invErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </Alert>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="PO Units"
              type="number"
              disabled={isReadOnly}
              value={String(poUnits)}
              onChange={(e) => setPoUnits(Number(e.target.value) || 0)}
            />
            <Input
              label="Invoiced Units"
              type="number"
              disabled={isReadOnly}
              value={String(invoicedUnits)}
              onChange={(e) => setInvoicedUnits(Number(e.target.value) || 0)}
            />
            <Input
              label="Dispatched Units"
              type="number"
              disabled={isReadOnly}
              value={String(dispatchedUnits)}
              onChange={(e) => setDispatchedUnits(Number(e.target.value) || 0)}
            />
            <Input
              label="Discrepancy (JOD)"
              type="number"
              disabled={isReadOnly}
              value={String(discrepancyJod)}
              onChange={(e) => setDiscrepancyJod(Number(e.target.value) || 0)}
            />
          </div>

          <Textarea
            label="Internal Investigation Log"
            rows={3}
            disabled={isReadOnly}
            placeholder="Document root cause found across PO, Invoice, and Internal Financial Record (duplicate 2-unit billing line)..."
            value={invSummary}
            onChange={(e) => setInvSummary(e.target.value)}
          />

          <div className="flex justify-end">
            <Button
              size="sm"
              variant="primary"
              disabled={isReadOnly}
              onClick={handleRecordInvestigation}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Record Invoice Investigation</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
