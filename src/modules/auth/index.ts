export { AuthService, authService } from './authService';
export {
  isValidRole,
  hasRole,
  assertHasRole,
  canAccessClassGroup,
  assertCanAccessClassGroup,
  canAccessStudentRecord,
  assertCanAccessStudentRecord,
  canManageSystem,
} from './authorization';
export type { AuthorizationContext } from './authorization';
export type { AuthSession, DemoAccountSummary, AuthOperationResult } from './types';
export {
  UserRoleSchema,
  SimulationTrackSchema,
  SimulationStatusSchema,
  LoginEmailSchema,
  UserSchema,
  AuthSessionSchema,
  StudentProfileSchema,
  TeacherProfileSchema,
  ClassGroupSchema,
  SimulationSessionSchema,
  AuditEntrySchema,
} from './schemas';
