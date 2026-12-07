import { useEffect, useMemo, useState } from 'react';
import { HardDrive, History, Laptop, Monitor, Network, Printer, Wrench } from 'lucide-react';
import { Alert, Badge, Button, EmptyState, Input, useToastStore } from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { useSimulationStore } from '../../core';
import { NEXA_IT_EMPLOYEES } from '../itSeedData';
import { useItWorkspaceStore } from '../itWorkspaceStore';
import { ItDeviceRecord, ItDeviceStatus } from '../types';

function deviceStatusTone(status: ItDeviceStatus) {
  switch (status) {
    case 'available':
      return 'success';
    case 'degraded':
    case 'maintenance':
      return 'warning';
    case 'unavailable':
      return 'danger';
  }
}

function renderDeviceIcon(type: ItDeviceRecord['deviceType']) {
  switch (type) {
    case 'Desktop PC':
      return Monitor;
    case 'Laptop':
      return Laptop;
    case 'Network Switch':
      return Network;
    case 'Network Printer':
      return Printer;
  }
}

/**
 * IT Device Manager application displaying asset inventory, employee ownership,
 * OS, hardware specs, maintenance history, device status, and hardware diagnostics.
 */
export function ItDeviceManagerApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const recordWorkspaceAction = useSimulationStore(
    (state) => state.recordWorkspaceAction,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  const workspace = useItWorkspaceStore((state) => state.workspace);
  const initForSession = useItWorkspaceStore((state) => state.initForSession);
  const runDeviceDiagnostic = useItWorkspaceStore(
    (state) => state.runDeviceDiagnostic,
  );
  const updateDeviceStatus = useItWorkspaceStore(
    (state) => state.updateDeviceStatus,
  );

  const [search, setSearch] = useState('');
  const [selectedDeviceId, setSelectedDeviceId] = useState('dev-acc-042');

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  const filteredDevices = useMemo(() => {
    if (!workspace) return [];
    const q = search.trim().toLowerCase();
    if (!q) return workspace.devices;
    return workspace.devices.filter((d) => {
      const emp = NEXA_IT_EMPLOYEES.find((e) => e.id === d.assignedEmployeeId);
      return (
        d.assetTag.toLowerCase().includes(q) ||
        d.name.toLowerCase().includes(q) ||
        d.department.toLowerCase().includes(q) ||
        (emp?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [workspace, search]);

  const selectedDevice =
    workspace?.devices.find((d) => d.id === selectedDeviceId) ??
    filteredDevices[0];

  if (!activeState || !workspace) {
    return (
      <div className="p-6">
        <EmptyState
          title="Device Manager unavailable"
          description="Start an IT WORKSIM session to inspect company hardware."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  const assignedEmployee = selectedDevice?.assignedEmployeeId
    ? NEXA_IT_EMPLOYEES.find((e) => e.id === selectedDevice.assignedEmployeeId)
    : undefined;

  function handleRunCheck(device: ItDeviceRecord, checkId: string, label: string) {
    runDeviceDiagnostic(device.id, checkId);
    recordWorkspaceAction(user, {
      appId: 'app-it-devicemanager',
      actionKey: `device-check:${device.assetTag}:${checkId}`,
      artifactType: 'log',
      summary: `Device Manager (${device.assetTag}): Executed "${label}".`,
      sourceTaskId:
        device.id === 'dev-acc-042'
          ? 'tsk-it-001'
          : device.id === 'dev-sw-hr-02'
            ? 'tsk-it-002'
            : undefined,
      criteriaPoints: { 'crit-it-tech': 3 },
    });
    pushToast({
      title: `${device.assetTag} Checked`,
      description: label,
      tone: 'info',
    });
  }

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <span>Nexa Hardware & Asset Inventory</span>
          </h3>
          <p className="text-xs text-slate-500 tabular-nums">
            {workspace.devices.length} managed endpoints & infrastructure assets
          </p>
        </div>
        <div className="w-60">
          <Input
            aria-label="Search device inventory"
            placeholder="Search asset, employee, dept..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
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
            ? 'Resume the simulation to update asset statuses or run hardware probes.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Hardware inventory and probe records are locked for assessment review.'}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
          {filteredDevices.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No matching devices"
                description="Try another asset tag, department, or employee name."
              />
            </div>
          ) : (
            filteredDevices.map((device) => {
              const Icon = renderDeviceIcon(device.deviceType);
              const emp = device.assignedEmployeeId
                ? NEXA_IT_EMPLOYEES.find((e) => e.id === device.assignedEmployeeId)
                : undefined;
              const isSelected = selectedDevice?.id === device.id;

              return (
                <button
                  key={device.id}
                  type="button"
                  onClick={() => setSelectedDeviceId(device.id)}
                  className={`w-full text-left p-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-mono text-xs font-bold text-slate-900">
                      <Icon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      {device.assetTag}
                    </span>
                    <Badge tone={deviceStatusTone(device.status)}>
                      {device.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-800">
                    {device.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {device.deviceType} · {emp ? emp.name : device.department}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {selectedDevice && (
            <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-xs font-bold text-blue-700">
                    {selectedDevice.assetTag} · {selectedDevice.deviceType}
                  </p>
                  <h4 className="mt-0.5 text-sm font-bold text-slate-900">
                    {selectedDevice.name}
                  </h4>
                </div>
                <select
                  aria-label={`Device status for ${selectedDevice.assetTag}`}
                  value={selectedDevice.status}
                  disabled={isReadOnly}
                  onChange={(e) => {
                    const next = e.target.value as ItDeviceStatus;
                    updateDeviceStatus(selectedDevice.id, next);
                    notify({
                      title: `${selectedDevice.assetTag} Status Updated`,
                      message: `Marked as ${next}.`,
                      tone: 'info',
                    });
                  }}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="available">Available</option>
                  <option value="unavailable">Unavailable</option>
                  <option value="degraded">Degraded</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-slate-500">Assigned Employee</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {assignedEmployee
                      ? `${assignedEmployee.name} (${assignedEmployee.department})`
                      : `Shared (${selectedDevice.department})`}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Operating System</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {selectedDevice.operatingSystem}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Hardware Specifications</dt>
                  <dd className="mt-0.5 font-mono text-[11px] text-slate-800 bg-slate-50 border border-slate-200 rounded p-2">
                    {selectedDevice.hardwareSpecs}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Physical & Port Connections</dt>
                  <dd className="mt-0.5 text-slate-800">
                    {selectedDevice.connectionSummary}
                  </dd>
                </div>
              </dl>

              {/* Hardware Diagnostic Checks */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Wrench className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  <span>Hardware & Connection Probes</span>
                </p>
                {selectedDevice.diagnosticChecks.map((check) => {
                  const ran = selectedDevice.runDiagnosticIds.includes(check.id);
                  return (
                    <div
                      key={check.id}
                      className="border border-slate-200 rounded-lg p-2.5 bg-slate-50/70 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-800">
                          {check.label}
                        </span>
                        {ran ? (
                          <Badge tone="success">Verified</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isReadOnly}
                            onClick={() =>
                              handleRunCheck(selectedDevice, check.id, check.label)
                            }
                          >
                            Inspect
                          </Button>
                        )}
                      </div>
                      {ran && (
                        <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded p-2">
                          {check.result}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Maintenance History */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>Maintenance History</span>
                </p>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {selectedDevice.maintenanceHistory.map((m, idx) => (
                    <div key={`${m.date}-${idx}`} className="p-2.5 text-xs">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {m.date}
                        </span>
                        <span>{m.technician}</span>
                      </div>
                      <p className="mt-0.5 text-slate-700">{m.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
