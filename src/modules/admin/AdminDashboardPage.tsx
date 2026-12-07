import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Alert,
  Button,
  ConfirmDialog,
  SurfaceCard,
  Tabs,
} from '@/src/components/ui';
import {
  adminResetDemoWorkspace,
  adminToggleClassTrack,
  getAdminPortalOverview,
  toggleDemoUserActiveStatus,
} from '@/src/modules/admin/adminService';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationTrack } from '@/src/types';
import {
  formatRoleLabel,
  formatShortDate,
  formatTrackLabel,
} from '@/src/utils/format';

type AdminTab = 'users' | 'classes' | 'audit';

/**
 * Administrative console for managing seeded demo users, class track configurations,
 * and security audit logs.
 */
export function AdminDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const refreshDemoAccounts = useAuthStore((state) => state.refreshDemoAccounts);
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [refreshTick, setRefreshTick] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  let overview;
  try {
    overview = user ? getAdminPortalOverview(user) : null;
  } catch (err) {
    return (
      <AppShell sectionTitle="Administration">
        <Alert tone="error" title="Access Denied">
          {err instanceof Error
            ? err.message
            : 'Administrator permissions are required.'}
        </Alert>
      </AppShell>
    );
  }

  void refreshTick;

  if (!overview) {
    return (
      <AppShell sectionTitle="Administration">
        <Alert tone="error" title="Session Unavailable">
          Please sign in with an administrator account.
        </Alert>
      </AppShell>
    );
  }

  function handleToggleUserStatus(targetUserId: string) {
    if (!user) return;
    try {
      const updated = toggleDemoUserActiveStatus(user, targetUserId);
      refreshDemoAccounts();
      setErrorMessage(null);
      setStatusMessage(
        `${updated.displayName} is now ${updated.isActive ? 'active' : 'deactivated'}.`,
      );
      setRefreshTick((prev) => prev + 1);
    } catch (err) {
      setStatusMessage(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update user status.',
      );
    }
  }

  function handleToggleClassTrack(classGroupId: string, track: SimulationTrack) {
    if (!user) return;
    try {
      const updated = adminToggleClassTrack(user, classGroupId, track);
      setErrorMessage(null);
      setStatusMessage(
        `${updated.code} tracks updated (${updated.assignedTracks.map(formatTrackLabel).join(', ') || 'None'}).`,
      );
      setRefreshTick((prev) => prev + 1);
    } catch (err) {
      setStatusMessage(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update class tracks.',
      );
    }
  }

  function handleResetDemo() {
    if (!user) return;
    try {
      adminResetDemoWorkspace(user);
      refreshDemoAccounts();
      setErrorMessage(null);
      setStatusMessage('Demonstration users and class configurations reset to defaults.');
      setRefreshTick((prev) => prev + 1);
    } catch (err) {
      setStatusMessage(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to reset demonstration data.',
      );
    }
  }

  return (
    <AppShell sectionTitle="Administration">
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Platform Governance · {overview.users.length} Users ·{' '}
              {overview.classGroups.length} Classes
            </p>
            <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
              WORKSIM Administration
            </h1>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmResetOpen(true)}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Demo Data</span>
          </Button>
        </header>

        {statusMessage && (
          <Alert tone="success" title="Governance Action Applied">
            {statusMessage}
          </Alert>
        )}

        {errorMessage && (
          <Alert tone="error" title="Governance Action Blocked">
            {errorMessage}
          </Alert>
        )}

        <Tabs
          ariaLabel="Administration sections"
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'users', label: 'Demo Users', count: overview.users.length },
            {
              id: 'classes',
              label: 'Classes & Tracks',
              count: overview.classGroups.length,
            },
            {
              id: 'audit',
              label: 'Audit Log',
              count: overview.auditEntries.length,
            },
          ]}
        />

        {activeTab === 'users' && (
          <SurfaceCard
            title="Seeded Demonstration Accounts"
            description="Manage account availability. Deactivated users are immediately rejected by session restoration and login."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {overview.users.map((entry) => {
                    const isSelf = entry.id === overview.admin.id;
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {entry.displayName}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">
                          {entry.email}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          {formatRoleLabel(entry.role)}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">
                          {entry.isActive ? (
                            <span className="text-emerald-700">Active</span>
                          ) : (
                            <span className="text-red-700">Deactivated</span>
                          )}
                        </td>
                        <td className="py-3 pl-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isSelf}
                            onClick={() => handleToggleUserStatus(entry.id)}
                          >
                            {isSelf
                              ? 'Current Admin'
                              : entry.isActive
                                ? 'Deactivate'
                                : 'Activate'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        )}

        {activeTab === 'classes' && (
          <SurfaceCard
            title="Class Cohorts & Track Assignments"
            description="Configure which WORKSIM simulation tracks are enabled for each academic cohort."
          >
            <div className="divide-y divide-slate-200">
              {overview.classGroups.map((group) => (
                <div
                  key={group.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {group.code} · {group.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {group.academicTerm} · {group.studentIds.length} students ·{' '}
                      {group.teacherIds.length} instructor(s)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {[SimulationTrack.IT, SimulationTrack.Business].map(
                      (track) => {
                        const enabled = group.assignedTracks.includes(track);
                        return (
                          <Button
                            key={track}
                            variant={enabled ? 'primary' : 'outline'}
                            size="sm"
                            onClick={() =>
                              handleToggleClassTrack(group.id, track)
                            }
                            aria-pressed={enabled}
                          >
                            {formatTrackLabel(track)}:{' '}
                            {enabled ? 'Enabled' : 'Disabled'}
                          </Button>
                        );
                      },
                    )}
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        )}

        {activeTab === 'audit' && (
          <SurfaceCard
            title="Authorization & Session Audit Trail"
            description="Recent authentication and role-enforced governance events recorded in the persistence store."
          >
            {overview.auditEntries.length === 0 ? (
              <p className="text-sm text-slate-600">
                No audit events recorded yet in this session.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">Action</th>
                      <th className="py-2.5 px-4">Actor</th>
                      <th className="py-2.5 px-4">Resource</th>
                      <th className="py-2.5 px-4">Outcome</th>
                      <th className="py-2.5 pl-4 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {overview.auditEntries.slice(0, 20).map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-4 font-mono text-slate-900">
                          {entry.action}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">
                          {entry.actorId} ({formatRoleLabel(entry.actorRole)})
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">
                          {entry.resourceType}:{entry.resourceId}
                        </td>
                        <td className="py-2.5 px-4 font-medium">
                          <span
                            className={
                              entry.outcome === 'allowed'
                                ? 'text-emerald-700'
                                : 'text-red-700'
                            }
                          >
                            {entry.outcome === 'allowed' ? 'Allowed' : 'Denied'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-4 text-right text-slate-500 tabular-nums">
                          {formatShortDate(entry.timestamp)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SurfaceCard>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmResetOpen}
        title="Reset Demo Accounts & Class Settings?"
        message="This restores all seeded demonstration users, student/teacher profiles, and class track assignments back to their default configuration."
        confirmLabel="Reset Defaults"
        cancelLabel="Cancel"
        destructive
        onConfirm={() => {
          setConfirmResetOpen(false);
          handleResetDemo();
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </AppShell>
  );
}
