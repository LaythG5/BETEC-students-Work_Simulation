import { z } from 'zod';
import { SimulationStatus, SimulationTrack, UserRole } from '@/src/types';

/**
 * Runtime validation schema for UserRole values.
 */
export const UserRoleSchema = z.nativeEnum(UserRole);

/**
 * Runtime validation schema for SimulationTrack values.
 */
export const SimulationTrackSchema = z.nativeEnum(SimulationTrack);

/**
 * Runtime validation schema for SimulationStatus values.
 */
export const SimulationStatusSchema = z.nativeEnum(SimulationStatus);

/**
 * Runtime validation schema for login email input.
 */
export const LoginEmailSchema = z
  .string()
  .trim()
  .min(3, 'Please enter a demonstration account email.')
  .email('Please enter a valid email address.');

/**
 * Runtime validation schema for User records.
 */
export const UserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  displayName: z.string().min(1),
  role: UserRoleSchema,
  isActive: z.boolean(),
  createdAt: z.string().min(1),
});

/**
 * Runtime validation schema for persisted AuthSession records.
 */
export const AuthSessionSchema = z.object({
  sessionId: z.string().min(1),
  userId: z.string().min(1),
  role: UserRoleSchema,
  issuedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
});

/**
 * Runtime validation schema for StudentProfile records.
 */
export const StudentProfileSchema = z.object({
  userId: z.string().min(1),
  studentCode: z.string().min(1),
  classGroupId: z.string().min(1),
  enrolledTracks: z.array(SimulationTrackSchema),
  cohortLabel: z.string().min(1),
});

/**
 * Runtime validation schema for TeacherProfile records.
 */
export const TeacherProfileSchema = z.object({
  userId: z.string().min(1),
  facultyCode: z.string().min(1),
  department: z.string().min(1),
  assignedClassIds: z.array(z.string().min(1)),
});

/**
 * Runtime validation schema for ClassGroup records.
 */
export const ClassGroupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  code: z.string().min(1),
  academicTerm: z.string().min(1),
  teacherIds: z.array(z.string().min(1)),
  studentIds: z.array(z.string().min(1)),
  assignedTracks: z.array(SimulationTrackSchema),
  allowStudentTrackSelection: z.boolean().optional(),
});

/**
 * Runtime validation schema for SimulationSession records.
 */
export const SimulationSessionSchema = z.object({
  id: z.string().min(1),
  studentId: z.string().min(1),
  classGroupId: z.string().min(1),
  track: SimulationTrackSchema,
  scenarioTitle: z.string().min(1),
  companyName: z.string().min(1),
  roleTitle: z.string().min(1),
  status: SimulationStatusSchema,
  startedAt: z.string().min(1),
  updatedAt: z.string().min(1),
  submittedAt: z.string().optional(),
});

/**
 * Runtime validation schema for AuditEntry records.
 */
export const AuditEntrySchema = z.object({
  id: z.string().min(1),
  actorId: z.string().min(1),
  actorRole: UserRoleSchema,
  action: z.string().min(1),
  resourceType: z.string().min(1),
  resourceId: z.string().min(1),
  outcome: z.enum(['allowed', 'denied']),
  timestamp: z.string().min(1),
  details: z.string().optional(),
});
