import { ClassGroup, StudentProfile, TeacherProfile, User, UserRole } from '@/src/types';
import { AuthenticationError, AuthorizationError } from '@/src/utils/errors';

/**
 * Supporting context required when evaluating cross-entity authorization boundaries.
 */
export interface AuthorizationContext {
  readonly classGroups: readonly ClassGroup[];
  readonly studentProfiles: readonly StudentProfile[];
  readonly teacherProfiles: readonly TeacherProfile[];
}

/**
 * Type guard verifying that a value is a recognized WORKSIM UserRole.
 */
export function isValidRole(value: unknown): value is UserRole {
  return (
    value === UserRole.Student ||
    value === UserRole.Teacher ||
    value === UserRole.Admin
  );
}

/**
 * Checks whether an authenticated, active user holds one of the allowed roles.
 */
export function hasRole(
  user: User | null,
  allowedRoles: readonly UserRole[],
): boolean {
  if (!user || !user.isActive || !isValidRole(user.role)) {
    return false;
  }
  return allowedRoles.includes(user.role);
}

/**
 * Enforces authentication and role membership inside domain services.
 * Throws AuthenticationError if unauthenticated, or AuthorizationError if role is denied.
 */
export function assertHasRole(
  user: User | null,
  allowedRoles: readonly UserRole[],
): User {
  if (!user) {
    throw new AuthenticationError();
  }
  if (!user.isActive || !isValidRole(user.role) || !allowedRoles.includes(user.role)) {
    throw new AuthorizationError('Your role does not permit this operation.');
  }
  return user;
}

/**
 * Determines whether an actor is authorized to inspect a specific class group.
 * - Admins may inspect any class group.
 * - Teachers may inspect only class groups explicitly assigned to them.
 * - Students may inspect only their own enrolled class group.
 */
export function canAccessClassGroup(
  actor: User | null,
  classGroup: ClassGroup,
  teacherProfiles: readonly TeacherProfile[] = [],
): boolean {
  if (!actor || !actor.isActive) {
    return false;
  }

  if (actor.role === UserRole.Admin) {
    return true;
  }

  if (actor.role === UserRole.Teacher) {
    const teacherProfile = teacherProfiles.find((p) => p.userId === actor.id);
    const listedOnClass = classGroup.teacherIds.includes(actor.id);
    const listedOnProfile = teacherProfile?.assignedClassIds.includes(classGroup.id) ?? false;
    return listedOnClass && listedOnProfile;
  }

  if (actor.role === UserRole.Student) {
    return classGroup.studentIds.includes(actor.id);
  }

  return false;
}

/**
 * Enforces class-group authorization inside domain services.
 */
export function assertCanAccessClassGroup(
  actor: User | null,
  classGroup: ClassGroup,
  teacherProfiles: readonly TeacherProfile[] = [],
): void {
  if (!actor) {
    throw new AuthenticationError();
  }
  if (!canAccessClassGroup(actor, classGroup, teacherProfiles)) {
    throw new AuthorizationError('You are not assigned to this class group.');
  }
}

/**
 * Determines whether an actor is authorized to read a specific student's private records
 * (sessions, evidence, assessments, or feedback).
 * - Students may access ONLY their own records.
 * - Teachers may access ONLY students enrolled in classes assigned to that teacher.
 * - Admins may access student records for platform administration.
 */
export function canAccessStudentRecord(
  actor: User | null,
  targetStudentId: string,
  context: AuthorizationContext,
): boolean {
  if (!actor || !actor.isActive || !targetStudentId.trim()) {
    return false;
  }

  if (actor.role === UserRole.Admin) {
    return true;
  }

  if (actor.role === UserRole.Student) {
    return actor.id === targetStudentId;
  }

  if (actor.role === UserRole.Teacher) {
    const studentProfile = context.studentProfiles.find(
      (profile) => profile.userId === targetStudentId,
    );
    if (!studentProfile) {
      return false;
    }

    const classGroup = context.classGroups.find(
      (group) => group.id === studentProfile.classGroupId,
    );
    if (!classGroup) {
      return false;
    }

    return (
      classGroup.studentIds.includes(targetStudentId) &&
      canAccessClassGroup(actor, classGroup, context.teacherProfiles)
    );
  }

  return false;
}

/**
 * Enforces student-record authorization inside domain services.
 */
export function assertCanAccessStudentRecord(
  actor: User | null,
  targetStudentId: string,
  context: AuthorizationContext,
): void {
  if (!actor) {
    throw new AuthenticationError();
  }
  if (!canAccessStudentRecord(actor, targetStudentId, context)) {
    throw new AuthorizationError(
      'Access to this student record is restricted to the student or an assigned instructor.',
    );
  }
}

/**
 * Checks whether an actor holds full system administration privileges.
 */
export function canManageSystem(actor: User | null): boolean {
  return hasRole(actor, [UserRole.Admin]);
}
