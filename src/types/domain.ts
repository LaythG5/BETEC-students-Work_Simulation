/**
 * Core domain enums, entities, and value contracts shared across WORKSIM modules.
 * All simulation tracks, assessment pipelines, and role portals depend on these types.
 */

/**
 * Platform access roles supported by WORKSIM.
 */
export enum UserRole {
  Student = 'student',
  Teacher = 'teacher',
  Admin = 'admin',
}

/**
 * Independent workplace simulation tracks available on the platform.
 */
export enum SimulationTrack {
  IT = 'it',
  Business = 'business',
}

/**
 * Lifecycle statuses for a student's simulation session.
 */
export enum SimulationStatus {
  NotStarted = 'not_started',
  Ready = 'ready',
  InProgress = 'in_progress',
  Paused = 'paused',
  Completed = 'completed',
  Submitted = 'submitted',
  Assessed = 'assessed',
}

/**
 * Base platform account identity.
 * Note: Passwords are never stored in client state or persistence layers.
 */
export interface User {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly isActive: boolean;
  readonly createdAt: string;
}

/**
 * Student-specific academic profile and track enrollment record.
 */
export interface StudentProfile {
  readonly userId: string;
  readonly studentCode: string;
  readonly classGroupId: string;
  readonly enrolledTracks: readonly SimulationTrack[];
  readonly cohortLabel: string;
}

/**
 * Teacher-specific faculty profile and authorized class assignments.
 */
export interface TeacherProfile {
  readonly userId: string;
  readonly facultyCode: string;
  readonly department: string;
  readonly assignedClassIds: readonly string[];
}

/**
 * Classroom cohort linking students, assigned teachers, and enabled simulation tracks.
 */
export interface ClassGroup {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly academicTerm: string;
  readonly teacherIds: readonly string[];
  readonly studentIds: readonly string[];
  readonly assignedTracks: readonly SimulationTrack[];
  readonly allowStudentTrackSelection?: boolean;
}

/**
 * Represents a student's active or completed run inside a specific simulation track.
 */
export interface SimulationSession {
  readonly id: string;
  readonly studentId: string;
  readonly classGroupId: string;
  readonly track: SimulationTrack;
  readonly scenarioTitle: string;
  readonly companyName: string;
  readonly roleTitle: string;
  readonly status: SimulationStatus;
  readonly startedAt: string;
  readonly updatedAt: string;
  readonly submittedAt?: string;
}

/**
 * Discrete workplace assignment inside a simulation scenario.
 */
export interface Task {
  readonly id: string;
  readonly track: SimulationTrack;
  readonly title: string;
  readonly description: string;
  readonly orderIndex: number;
  readonly competencyIds: readonly string[];
  readonly maxPoints: number;
}

/**
 * Captured artifact or decision record submitted by a student during a simulation.
 */
export interface Evidence {
  readonly id: string;
  readonly sessionId: string;
  readonly studentId: string;
  readonly taskId: string;
  readonly artifactType: 'document' | 'message' | 'decision' | 'log';
  readonly summary: string;
  readonly createdAt: string;
}

/**
 * Evaluative workplace skill dimension measured across simulation deliverables.
 */
export interface Competency {
  readonly id: string;
  readonly track: SimulationTrack;
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly weight: number;
}

/**
 * Deterministic competency evaluation produced for a submitted simulation session.
 */
export interface Assessment {
  readonly id: string;
  readonly sessionId: string;
  readonly studentId: string;
  readonly track: SimulationTrack;
  readonly totalScore: number;
  readonly maxScore: number;
  readonly competencyScores: Readonly<Record<string, number>>;
  readonly evaluatedAt: string;
  readonly evaluatorId: string;
  readonly scoreReleased?: boolean;
}

/**
 * Structured coaching feedback attached to an assessment by a teacher or rubric rule.
 */
export interface Feedback {
  readonly id: string;
  readonly assessmentId: string;
  readonly sessionId: string;
  readonly authorId: string;
  readonly summary: string;
  readonly strengths: readonly string[];
  readonly growthAreas: readonly string[];
  readonly createdAt: string;
}

/**
 * Immutable audit trail record for security-relevant and academic state changes.
 */
export interface AuditEntry {
  readonly id: string;
  readonly actorId: string;
  readonly actorRole: UserRole;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly outcome: 'allowed' | 'denied';
  readonly timestamp: string;
  readonly details?: string;
}
