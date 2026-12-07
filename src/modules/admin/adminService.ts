import { TRACK_CATALOG } from '@/src/app/config/appConfig';
import {
  AuthService,
  assertHasRole,
  authService as defaultAuthService,
} from '@/src/modules/auth';
import {
  AuditEntry,
  ClassGroup,
  SimulationTrack,
  User,
  UserRole,
} from '@/src/types';
import { DomainValidationError } from '@/src/utils/errors';

/**
 * Administrative view payload containing system-wide users, classes, track configs, and audit entries.
 */
export interface AdminPortalOverview {
  readonly admin: User;
  readonly users: readonly User[];
  readonly classGroups: readonly ClassGroup[];
  readonly tracks: typeof TRACK_CATALOG;
  readonly auditEntries: readonly AuditEntry[];
}

/**
 * Retrieves system-wide governance data strictly for Admin users.
 */
export function getAdminPortalOverview(
  actor: User | null,
  service: AuthService = defaultAuthService,
): AdminPortalOverview {
  const authorizedAdmin = assertHasRole(actor, [UserRole.Admin]);

  return {
    admin: authorizedAdmin,
    users: service.getUsers(),
    classGroups: service.getClassGroups(),
    tracks: TRACK_CATALOG,
    auditEntries: service.getAuditLog(),
  };
}

/**
 * Enables or disables a demonstration account (Admins cannot deactivate themselves).
 */
export function toggleDemoUserActiveStatus(
  actor: User | null,
  targetUserId: string,
  service: AuthService = defaultAuthService,
): User {
  const authorizedAdmin = assertHasRole(actor, [UserRole.Admin]);

  if (authorizedAdmin.id === targetUserId) {
    throw new DomainValidationError(
      'Active administrator cannot deactivate their own account.',
    );
  }

  const users = service.getUsers();
  const target = users.find((u) => u.id === targetUserId);
  if (!target) {
    throw new DomainValidationError('Target user account could not be found.');
  }

  const updatedUser: User = {
    ...target,
    isActive: !target.isActive,
  };

  service.saveUsers(
    users.map((u) => (u.id === targetUserId ? updatedUser : u)),
  );

  service.recordAudit({
    actorId: authorizedAdmin.id,
    actorRole: authorizedAdmin.role,
    action: updatedUser.isActive ? 'ADMIN_ACTIVATE_USER' : 'ADMIN_DEACTIVATE_USER',
    resourceType: 'user',
    resourceId: targetUserId,
    outcome: 'allowed',
  });

  return updatedUser;
}

/**
 * Toggles a simulation track assignment for any class group on behalf of an Admin.
 */
export function adminToggleClassTrack(
  actor: User | null,
  classGroupId: string,
  track: SimulationTrack,
  service: AuthService = defaultAuthService,
): ClassGroup {
  const authorizedAdmin = assertHasRole(actor, [UserRole.Admin]);

  const classGroups = service.getClassGroups();
  const target = classGroups.find((group) => group.id === classGroupId);
  if (!target) {
    throw new DomainValidationError('Class group could not be found.');
  }

  const hasTrack = target.assignedTracks.includes(track);
  const updatedGroup: ClassGroup = {
    ...target,
    assignedTracks: hasTrack
      ? target.assignedTracks.filter((item) => item !== track)
      : [...target.assignedTracks, track],
  };

  service.saveClassGroups(
    classGroups.map((group) =>
      group.id === classGroupId ? updatedGroup : group,
    ),
  );

  service.recordAudit({
    actorId: authorizedAdmin.id,
    actorRole: authorizedAdmin.role,
    action: hasTrack ? 'ADMIN_REMOVE_CLASS_TRACK' : 'ADMIN_ADD_CLASS_TRACK',
    resourceType: 'class_group',
    resourceId: classGroupId,
    outcome: 'allowed',
    details: `Track: ${track}`,
  });

  return updatedGroup;
}

/**
 * Resets demonstration users, profiles, and class configurations back to initial defaults.
 */
export function adminResetDemoWorkspace(
  actor: User | null,
  service: AuthService = defaultAuthService,
): void {
  const authorizedAdmin = assertHasRole(actor, [UserRole.Admin]);
  service.resetSeededData();
  service.recordAudit({
    actorId: authorizedAdmin.id,
    actorRole: authorizedAdmin.role,
    action: 'ADMIN_RESET_DEMO_DATA',
    resourceType: 'workspace',
    resourceId: 'seed-defaults',
    outcome: 'allowed',
  });
}
