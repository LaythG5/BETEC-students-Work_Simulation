import { useEffect, useMemo } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Server, Wifi } from 'lucide-react';
import { Alert, Badge, Button, DataTable, EmptyState, useToastStore } from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { ClockService, useSimulationStore } from '../../core';
import {
  IT_DEPARTMENT_CONNECTIVITY,
  IT_MONITORED_SERVICES,
  IT_NETWORK_NODES,
} from '../itSeedData';
import { useItWorkspaceStore } from '../itWorkspaceStore';
import { NetworkHealthStatus } from '../types';

function healthTone(status: NetworkHealthStatus) {
  switch (status) {
    case 'healthy':
      return 'success';
    case 'warning':
      return 'warning';
    case 'critical':
    case 'offline':
      return 'danger';
  }
}

/**
 * IT Network Monitor application showing enterprise connectivity, switch/router health,
 * active incident indicators, service availability, and live root-cause probes.
 */
export function ItNetworkMonitorApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const recordWorkspaceAction = useSimulationStore(
    (state) => state.recordWorkspaceAction,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  const workspace = useItWorkspaceStore((state) => state.workspace);
  const initForSession = useItWorkspaceStore((state) => state.initForSession);
  const probeNetworkNode = useItWorkspaceStore(
    (state) => state.probeNetworkNode,
  );

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  const elapsedMinutes = useMemo(() => {
    if (!activeState) return 0;
    return ClockService.getElapsedMinutes(
      activeState.simulatedStartTime,
      activeState.simulatedCurrentTime,
    );
  }, [activeState]);

  if (!activeState || !workspace) {
    return (
      <div className="p-6">
        <EmptyState
          title="Network Monitor unavailable"
          description="Launch an IT WORKSIM shift to inspect enterprise telemetry."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  const activeAlerts = IT_NETWORK_NODES.filter(
    (node) =>
      node.incidentStatusAtMinutes &&
      elapsedMinutes >= node.incidentStatusAtMinutes.atMinutes,
  );

  function handleProbe(nodeId: string, nodeName: string) {
    probeNetworkNode(nodeId);
    recordWorkspaceAction(user, {
      appId: 'app-it-networkmonitor',
      actionKey: `probe:${nodeId}`,
      artifactType: 'log',
      summary: `Network Monitor: Ran root-cause diagnostic probe on ${nodeName}.`,
      sourceTaskId: 'tsk-it-002',
      criteriaPoints: {
        'crit-it-tech': nodeId === 'net-sw-hr-02' ? 8 : 3,
      },
    });
    notify({
      title: `${nodeName} Probe Complete`,
      message: 'Telemetry diagnostic saved to simulation evidence.',
      tone: 'info',
    });
    pushToast({
      title: 'Network Probe Recorded',
      description: `Captured diagnostics for ${nodeName}.`,
      tone: 'info',
    });
  }

  return (
    <div className="p-4 sm:p-5 space-y-5">
      {/* Top Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Nexa Enterprise Network Monitor</span>
          </h3>
          <p className="text-xs text-slate-500 tabular-nums">
            Shift Clock {ClockService.formatClockDisplay(activeState.simulatedCurrentTime)} · {activeAlerts.length} active incident indicator(s)
          </p>
        </div>

        <Badge tone={activeAlerts.length > 0 ? 'warning' : 'success'}>
          {activeAlerts.length > 0
            ? 'Degraded — HR Wing Warning'
            : 'Nominal — All Services Healthy'}
        </Badge>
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
            ? 'Resume the simulation to run network diagnostic probes.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Network telemetry and diagnostic probe records are locked for review.'}
        </Alert>
      )}

      {activeAlerts.length > 0 && (
        <Alert tone="warning" title="Active Network Incident Indicator">
          {activeAlerts.map((a) => (
            <p key={a.id} className="text-xs">
              <span className="font-mono font-bold">{a.name}</span>:{' '}
              {a.incidentStatusAtMinutes?.warningMessage}
            </p>
          ))}
        </Alert>
      )}

      {/* Network Devices & Probes */}
      <section className="space-y-2.5">
        <h4 className="text-xs font-semibold text-slate-900">
          Network Infrastructure Devices
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {IT_NETWORK_NODES.map((node) => {
            const incidentActive =
              node.incidentStatusAtMinutes &&
              elapsedMinutes >= node.incidentStatusAtMinutes.atMinutes;
            const currentStatus = incidentActive
              ? node.incidentStatusAtMinutes!.status
              : node.baseStatus;
            const probed = workspace.probedNetworkNodeIds.includes(node.id);

            return (
              <div
                key={node.id}
                className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-slate-900">
                      {node.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {node.role} · {node.department} ·{' '}
                      <span className="font-mono">{node.ipAddress}</span>
                    </p>
                  </div>
                  <Badge tone={healthTone(currentStatus)}>{currentStatus}</Badge>
                </div>

                {incidentActive && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2 flex items-start gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{node.incidentStatusAtMinutes?.warningMessage}</span>
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  {probed ? (
                    <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Probe Logged
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      Run diagnostic to isolate path
                    </span>
                  )}
                  <Button
                    size="sm"
                    variant={probed ? 'outline' : 'primary'}
                    disabled={isReadOnly}
                    onClick={() => handleProbe(node.id, node.name)}
                  >
                    {node.diagnosticProbeLabel}
                  </Button>
                </div>

                {probed && (
                  <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded p-2">
                    {node.diagnosticProbeOutput}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Department Connectivity & Service Availability */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="space-y-2">
          <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
            <Wifi className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Department Connectivity</span>
          </h4>
          <DataTable
            rows={IT_DEPARTMENT_CONNECTIVITY}
            getRowKey={(row) => row.department}
            columns={[
              {
                key: 'dept',
                header: 'Department',
                render: (row) => (
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      {row.department}
                    </p>
                    {row.incidentAtMinutes &&
                      elapsedMinutes >= row.incidentAtMinutes.atMinutes && (
                        <p className="text-[11px] text-rose-700">
                          {row.incidentAtMinutes.summary}
                        </p>
                      )}
                  </div>
                ),
              },
              {
                key: 'users',
                header: 'Users',
                align: 'right',
                render: (row) => (
                  <span className="font-mono text-xs tabular-nums">
                    {row.activeUsers}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                align: 'right',
                render: (row) => {
                  const status =
                    row.incidentAtMinutes &&
                    elapsedMinutes >= row.incidentAtMinutes.atMinutes
                      ? row.incidentAtMinutes.status
                      : row.baseStatus;
                  return <Badge tone={healthTone(status)}>{status}</Badge>;
                },
              },
            ]}
          />
        </section>

        <section className="space-y-2">
          <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
            <Server className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Service Availability</span>
          </h4>
          <DataTable
            rows={IT_MONITORED_SERVICES}
            getRowKey={(row) => row.id}
            columns={[
              {
                key: 'svc',
                header: 'Service',
                render: (row) => (
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      {row.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {row.degradedAtMinutes &&
                      elapsedMinutes >= row.degradedAtMinutes.atMinutes
                        ? row.degradedAtMinutes.note
                        : row.scope}
                    </p>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                align: 'right',
                render: (row) => {
                  const status =
                    row.degradedAtMinutes &&
                    elapsedMinutes >= row.degradedAtMinutes.atMinutes
                      ? row.degradedAtMinutes.status
                      : row.baseStatus;
                  return <Badge tone={healthTone(status)}>{status}</Badge>;
                },
              },
            ]}
          />
        </section>
      </div>
    </div>
  );
}
