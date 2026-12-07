import { z } from 'zod';
import { DEMO_SESSION_TTL_MS, STORAGE_KEYS } from '@/src/app/config/appConfig';
import {
  LocalStorageAdapter,
  StorageAdapter,
  readValidatedStorage,
  writeValidatedStorage,
} from '@/src/services/storage/StorageAdapter';
import { AuditEntry, ClassGroup, StudentProfile, TeacherProfile, User } from '@/src/types';
import {
  AuditEntrySchema,
  AuthSessionSchema,
  ClassGroupSchema,
  LoginEmailSchema,
  StudentProfileSchema,
  TeacherProfileSchema,
  UserSchema,
} from './schemas';
import {
  SEED_CLASS_GROUPS,
  SEED_STUDENT_PROFILES,
  SEED_TEACHER_PROFILES,
  SEED_USERS,
} from './seedData';
import { AuthOperationResult, AuthSession, DemoAccountSummary } from './types';

const UserListSchema = z.array(UserSchema);
const StudentProfileListSchema = z.array(StudentProfileSchema);
const TeacherProfileListSchema = z.array(TeacherProfileSchema);
const ClassGroupListSchema = z.array(ClassGroupSchema);
const AuditLogSchema = z.array(AuditEntrySchema);

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Demonstration authentication and session persistence service.
 *
 * SECURITY LIMITATION:
 * This service is designed strictly for hackathon demonstration using LocalStorage.
 * It does not verify cryptographic credentials or provide server-side token security.
 * Do not deploy this authentication pattern for production workloads.
 */
export class AuthService {
  private readonly storage: StorageAdapter;

  constructor(storage: StorageAdapter = new LocalStorageAdapter()) {
    this.storage = storage;
  }

  /**
   * Ensures demonstration users, profiles, and class groups are seeded and schema-valid.
   */
  public ensureSeededData(): void {
    const existingUsers = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.DEMO_USERS,
      UserListSchema,
    );
    if (!existingUsers || existingUsers.length === 0) {
      writeValidatedStorage(
        this.storage,
        STORAGE_KEYS.DEMO_USERS,
        UserListSchema,
        [...SEED_USERS],
      );
    }

    const existingStudents = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.STUDENT_PROFILES,
      StudentProfileListSchema,
    );
    if (!existingStudents || existingStudents.length === 0) {
      writeValidatedStorage(
        this.storage,
        STORAGE_KEYS.STUDENT_PROFILES,
        StudentProfileListSchema,
        SEED_STUDENT_PROFILES.map((profile) => ({
          ...profile,
          enrolledTracks: [...profile.enrolledTracks],
        })),
      );
    }

    const existingTeachers = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.TEACHER_PROFILES,
      TeacherProfileListSchema,
    );
    if (!existingTeachers || existingTeachers.length === 0) {
      writeValidatedStorage(
        this.storage,
        STORAGE_KEYS.TEACHER_PROFILES,
        TeacherProfileListSchema,
        SEED_TEACHER_PROFILES.map((profile) => ({
          ...profile,
          assignedClassIds: [...profile.assignedClassIds],
        })),
      );
    }

    const existingClasses = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.CLASS_GROUPS,
      ClassGroupListSchema,
    );
    if (!existingClasses || existingClasses.length === 0) {
      writeValidatedStorage(
        this.storage,
        STORAGE_KEYS.CLASS_GROUPS,
        ClassGroupListSchema,
        SEED_CLASS_GROUPS.map((group) => ({
          ...group,
          teacherIds: [...group.teacherIds],
          studentIds: [...group.studentIds],
          assignedTracks: [...group.assignedTracks],
        })),
      );
    }
  }

  /**
   * Resets demonstration users, profiles, and class groups back to initial seed fixtures.
   */
  public resetSeededData(): void {
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.DEMO_USERS,
      UserListSchema,
      [...SEED_USERS],
    );
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.STUDENT_PROFILES,
      StudentProfileListSchema,
      SEED_STUDENT_PROFILES.map((profile) => ({
        ...profile,
        enrolledTracks: [...profile.enrolledTracks],
      })),
    );
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.TEACHER_PROFILES,
      TeacherProfileListSchema,
      SEED_TEACHER_PROFILES.map((profile) => ({
        ...profile,
        assignedClassIds: [...profile.assignedClassIds],
      })),
    );
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.CLASS_GROUPS,
      ClassGroupListSchema,
      SEED_CLASS_GROUPS.map((group) => ({
        ...group,
        teacherIds: [...group.teacherIds],
        studentIds: [...group.studentIds],
        assignedTracks: [...group.assignedTracks],
      })),
    );
  }

  /**
   * Returns all validated users currently in the demo directory.
   */
  public getUsers(): readonly User[] {
    this.ensureSeededData();
    return (
      readValidatedStorage(this.storage, STORAGE_KEYS.DEMO_USERS, UserListSchema) ?? []
    );
  }

  /**
   * Returns validated student profiles from persistence.
   */
  public getStudentProfiles(): readonly StudentProfile[] {
    this.ensureSeededData();
    return (
      readValidatedStorage(
        this.storage,
        STORAGE_KEYS.STUDENT_PROFILES,
        StudentProfileListSchema,
      ) ?? []
    );
  }

  /**
   * Returns validated teacher profiles from persistence.
   */
  public getTeacherProfiles(): readonly TeacherProfile[] {
    this.ensureSeededData();
    return (
      readValidatedStorage(
        this.storage,
        STORAGE_KEYS.TEACHER_PROFILES,
        TeacherProfileListSchema,
      ) ?? []
    );
  }

  /**
   * Returns validated class groups from persistence.
   */
  public getClassGroups(): readonly ClassGroup[] {
    this.ensureSeededData();
    return (
      readValidatedStorage(
        this.storage,
        STORAGE_KEYS.CLASS_GROUPS,
        ClassGroupListSchema,
      ) ?? []
    );
  }

  /**
   * Persists an updated user directory (invoked by authorized Admin operations).
   */
  public saveUsers(users: readonly User[]): void {
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.DEMO_USERS,
      UserListSchema,
      [...users],
    );
  }

  /**
   * Persists updated student profiles (invoked by authorized Teacher/Admin track enrollment operations).
   */
  public saveStudentProfiles(profiles: readonly StudentProfile[]): void {
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.STUDENT_PROFILES,
      StudentProfileListSchema,
      profiles.map((profile) => ({
        ...profile,
        enrolledTracks: [...profile.enrolledTracks],
      })),
    );
  }

  /**
   * Persists updated class groups (invoked by authorized Teacher/Admin operations).
   */
  public saveClassGroups(classGroups: readonly ClassGroup[]): void {
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.CLASS_GROUPS,
      ClassGroupListSchema,
      classGroups.map((group) => ({
        ...group,
        teacherIds: [...group.teacherIds],
        studentIds: [...group.studentIds],
        assignedTracks: [...group.assignedTracks],
      })),
    );
  }

  /**
   * Lists demonstration accounts with non-sensitive display metadata for the login view.
   */
  public listDemoAccounts(): readonly DemoAccountSummary[] {
    const users = this.getUsers();
    const studentProfiles = this.getStudentProfiles();
    const teacherProfiles = this.getTeacherProfiles();
    const classGroups = this.getClassGroups();

    return users.map((user) => {
      let subtitle = 'Platform Governance';
      if (user.role === 'student') {
        const profile = studentProfiles.find((s) => s.userId === user.id);
        const cls = classGroups.find((c) => c.id === profile?.classGroupId);
        subtitle = cls ? `${cls.code} · ${cls.name}` : 'Enrolled Student';
      } else if (user.role === 'teacher') {
        const profile = teacherProfiles.find((t) => t.userId === user.id);
        const assignedCodes = classGroups
          .filter((c) => profile?.assignedClassIds.includes(c.id))
          .map((c) => c.code);
        subtitle =
          assignedCodes.length > 0
            ? `Assigned: ${assignedCodes.join(', ')}`
            : 'Faculty Reviewer';
      }

      return {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        subtitle,
        isActive: user.isActive,
      };
    });
  }

  /**
   * Signs in using a demonstration account identifier.
   */
  public loginAsDemoUser(userId: string): AuthOperationResult {
    this.ensureSeededData();
    const trimmedId = userId.trim();
    if (!trimmedId) {
      return {
        ok: false,
        user: null,
        session: null,
        errorMessage: 'Please select a valid demonstration account.',
      };
    }

    const user = this.getUsers().find((candidate) => candidate.id === trimmedId);
    if (!user) {
      return {
        ok: false,
        user: null,
        session: null,
        errorMessage: 'Account could not be verified.',
      };
    }

    return this.createSessionForUser(user);
  }

  /**
   * Signs in using a demonstration account email address validated via Zod.
   */
  public loginWithEmail(email: string): AuthOperationResult {
    this.ensureSeededData();
    const parsedEmail = LoginEmailSchema.safeParse(email);
    if (!parsedEmail.success) {
      return {
        ok: false,
        user: null,
        session: null,
        errorMessage: parsedEmail.error.issues[0]?.message ?? 'Invalid email format.',
      };
    }

    const normalized = parsedEmail.data.toLowerCase();
    const user = this.getUsers().find(
      (candidate) => candidate.email.toLowerCase() === normalized,
    );

    if (!user) {
      return {
        ok: false,
        user: null,
        session: null,
        errorMessage: 'No demonstration account matches that email address.',
      };
    }

    return this.createSessionForUser(user);
  }

  /**
   * Restores and strictly validates a persisted session from storage.
   * Rejects malformed payloads, expired sessions, inactive users, or role mismatches.
   */
  public restoreSession(now: Date = new Date()): AuthOperationResult {
    this.ensureSeededData();

    const session = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.AUTH_SESSION,
      AuthSessionSchema,
    );

    if (!session) {
      this.storage.removeItem(STORAGE_KEYS.AUTH_SESSION);
      return { ok: false, user: null, session: null };
    }

    const expiresAtMs = Date.parse(session.expiresAt);
    const issuedAtMs = Date.parse(session.issuedAt);
    if (
      Number.isNaN(expiresAtMs) ||
      Number.isNaN(issuedAtMs) ||
      expiresAtMs <= now.getTime() ||
      issuedAtMs > now.getTime() + 60_000
    ) {
      this.storage.removeItem(STORAGE_KEYS.AUTH_SESSION);
      return {
        ok: false,
        user: null,
        session: null,
        errorMessage: 'Your demonstration session expired. Please sign in again.',
      };
    }

    const user = this.getUsers().find((candidate) => candidate.id === session.userId);
    if (!user || !user.isActive || user.role !== session.role) {
      this.storage.removeItem(STORAGE_KEYS.AUTH_SESSION);
      return {
        ok: false,
        user: null,
        session: null,
        errorMessage: 'Persisted session could not be verified and was cleared.',
      };
    }

    return {
      ok: true,
      user,
      session,
    };
  }

  /**
   * Terminates the current demonstration session and clears persisted session state.
   */
  public logout(actor?: User | null): void {
    this.storage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    if (actor) {
      this.recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'AUTH_LOGOUT',
        resourceType: 'session',
        resourceId: actor.id,
        outcome: 'allowed',
      });
    }
  }

  /**
   * Records an immutable audit entry in the persistence store.
   */
  public recordAudit(
    entry: Omit<AuditEntry, 'id' | 'timestamp'>,
  ): AuditEntry {
    const existing =
      readValidatedStorage(this.storage, STORAGE_KEYS.AUDIT_LOG, AuditLogSchema) ?? [];
    const nextEntry: AuditEntry = {
      ...entry,
      id: generateId('aud'),
      timestamp: new Date().toISOString(),
    };
    const bounded = [nextEntry, ...existing].slice(0, 100);
    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.AUDIT_LOG,
      AuditLogSchema,
      bounded,
    );
    return nextEntry;
  }

  /**
   * Reads validated audit entries (should only be exposed via authorized Admin service).
   */
  public getAuditLog(): readonly AuditEntry[] {
    return (
      readValidatedStorage(this.storage, STORAGE_KEYS.AUDIT_LOG, AuditLogSchema) ?? []
    );
  }

  private createSessionForUser(user: User): AuthOperationResult {
    if (!user.isActive) {
      return {
        ok: false,
        user: null,
        session: null,
        errorMessage: 'This demonstration account is currently deactivated.',
      };
    }

    const now = new Date();
    const session: AuthSession = {
      sessionId: generateId('sess'),
      userId: user.id,
      role: user.role,
      issuedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + DEMO_SESSION_TTL_MS).toISOString(),
    };

    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.AUTH_SESSION,
      AuthSessionSchema,
      session,
    );

    this.recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'AUTH_LOGIN',
      resourceType: 'session',
      resourceId: session.sessionId,
      outcome: 'allowed',
    });

    return {
      ok: true,
      user,
      session,
    };
  }
}

/**
 * Default singleton AuthService instance backed by LocalStorageAdapter.
 */
export const authService = new AuthService();
