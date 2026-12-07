import {
  Assessment,
  ClassGroup,
  Evidence,
  Feedback,
  SimulationSession,
  SimulationStatus,
  SimulationTrack,
  StudentProfile,
  TeacherProfile,
  User,
  UserRole,
} from '@/src/types';

/**
 * Fictional demonstration users seeded for hackathon evaluation.
 * No passwords are stored; login uses explicit demonstration role selection or demo email.
 */
export const SEED_USERS: readonly User[] = [
  {
    id: 'usr-student-1',
    email: 'maya.lin@worksim.demo',
    displayName: 'Maya Lin',
    role: UserRole.Student,
    isActive: true,
    createdAt: '2026-09-01T08:00:00.000Z',
  },
  {
    id: 'usr-student-2',
    email: 'marcus.vance@worksim.demo',
    displayName: 'Marcus Vance',
    role: UserRole.Student,
    isActive: true,
    createdAt: '2026-09-01T08:05:00.000Z',
  },
  {
    id: 'usr-student-3',
    email: 'priya.nair@worksim.demo',
    displayName: 'Priya Nair',
    role: UserRole.Student,
    isActive: true,
    createdAt: '2026-09-02T09:00:00.000Z',
  },
  {
    id: 'usr-teacher-1',
    email: 'elena.rostova@worksim.demo',
    displayName: 'Dr. Elena Rostova',
    role: UserRole.Teacher,
    isActive: true,
    createdAt: '2026-08-20T10:00:00.000Z',
  },
  {
    id: 'usr-teacher-2',
    email: 'david.okafor@worksim.demo',
    displayName: 'Prof. David Okafor',
    role: UserRole.Teacher,
    isActive: true,
    createdAt: '2026-08-20T10:15:00.000Z',
  },
  {
    id: 'usr-admin-1',
    email: 'jordan.alvarez@worksim.demo',
    displayName: 'Jordan Alvarez',
    role: UserRole.Admin,
    isActive: true,
    createdAt: '2026-08-01T09:00:00.000Z',
  },
];

/**
 * Fictional student academic profiles mapped to seeded student accounts.
 */
export const SEED_STUDENT_PROFILES: readonly StudentProfile[] = [
  {
    userId: 'usr-student-1',
    studentCode: 'STU-204-018',
    classGroupId: 'cls-cs-204',
    enrolledTracks: [SimulationTrack.IT, SimulationTrack.Business],
    cohortLabel: 'Fall 2026 Applied Systems Cohort',
  },
  {
    userId: 'usr-student-2',
    studentCode: 'STU-204-027',
    classGroupId: 'cls-cs-204',
    enrolledTracks: [SimulationTrack.IT],
    cohortLabel: 'Fall 2026 Applied Systems Cohort',
  },
  {
    userId: 'usr-student-3',
    studentCode: 'STU-310-009',
    classGroupId: 'cls-bus-310',
    enrolledTracks: [SimulationTrack.Business],
    cohortLabel: 'Fall 2026 Enterprise Operations Cohort',
  },
];

/**
 * Fictional teacher profiles with strictly scoped class assignments.
 */
export const SEED_TEACHER_PROFILES: readonly TeacherProfile[] = [
  {
    userId: 'usr-teacher-1',
    facultyCode: 'FAC-108',
    department: 'Information Systems & Technology',
    assignedClassIds: ['cls-cs-204'],
  },
  {
    userId: 'usr-teacher-2',
    facultyCode: 'FAC-214',
    department: 'Business Operations & Strategy',
    assignedClassIds: ['cls-bus-310'],
  },
];

/**
 * Fictional classroom cohorts used to enforce teacher class authorization boundaries.
 */
export const SEED_CLASS_GROUPS: readonly ClassGroup[] = [
  {
    id: 'cls-cs-204',
    name: 'Applied Workplace Systems Lab',
    code: 'CS-204',
    academicTerm: 'Fall 2026',
    teacherIds: ['usr-teacher-1'],
    studentIds: ['usr-student-1', 'usr-student-2'],
    assignedTracks: [SimulationTrack.IT, SimulationTrack.Business],
    allowStudentTrackSelection: true,
  },
  {
    id: 'cls-bus-310',
    name: 'Enterprise Operations Practicum',
    code: 'BUS-310',
    academicTerm: 'Fall 2026',
    teacherIds: ['usr-teacher-2'],
    studentIds: ['usr-student-3'],
    assignedTracks: [SimulationTrack.Business],
    allowStudentTrackSelection: false,
  },
];

/**
 * Baseline simulation session records used strictly for validating role-based access
 * and data isolation before the simulation desktop module is built.
 */
export const SEED_SIMULATION_SESSIONS: readonly SimulationSession[] = [
  {
    id: 'sim-maya-bus-prev',
    studentId: 'usr-student-1',
    classGroupId: 'cls-cs-204',
    track: SimulationTrack.Business,
    scenarioTitle: 'Q3 Procurement & Supplier SLA Alignment',
    companyName: 'Harborview Retail Group',
    roleTitle: 'Associate Operations Coordinator',
    status: SimulationStatus.Assessed,
    startedAt: '2026-09-18T09:00:00.000Z',
    updatedAt: '2026-09-18T12:00:00.000Z',
    submittedAt: '2026-09-18T12:00:00.000Z',
  },
  {
    id: 'sim-maya-it-prev',
    studentId: 'usr-student-1',
    classGroupId: 'cls-cs-204',
    track: SimulationTrack.IT,
    scenarioTitle: 'VPN Access Escalation & Ticket Routing',
    companyName: 'Northbridge Cloud Systems',
    roleTitle: 'Junior Systems Operations Analyst',
    status: SimulationStatus.Submitted,
    startedAt: '2026-09-25T10:00:00.000Z',
    updatedAt: '2026-09-25T13:15:00.000Z',
    submittedAt: '2026-09-25T13:15:00.000Z',
  },
  {
    id: 'sim-marcus-it-01',
    studentId: 'usr-student-2',
    classGroupId: 'cls-cs-204',
    track: SimulationTrack.IT,
    scenarioTitle: 'Service Outage Triage & Stakeholder Escalation',
    companyName: 'Northbridge Cloud Systems',
    roleTitle: 'Junior Systems Operations Analyst',
    status: SimulationStatus.InProgress,
    startedAt: '2026-10-02T11:30:00.000Z',
    updatedAt: '2026-10-02T12:15:00.000Z',
  },
  {
    id: 'sim-priya-bus-01',
    studentId: 'usr-student-3',
    classGroupId: 'cls-bus-310',
    track: SimulationTrack.Business,
    scenarioTitle: 'Q4 Vendor Variance & Margin Recovery Plan',
    companyName: 'Harborview Retail Group',
    roleTitle: 'Associate Operations Coordinator',
    status: SimulationStatus.Submitted,
    startedAt: '2026-10-03T09:00:00.000Z',
    updatedAt: '2026-10-03T16:40:00.000Z',
    submittedAt: '2026-10-03T16:40:00.000Z',
  },
];

/**
 * Private baseline evidence fixtures used to verify student record isolation.
 */
export const SEED_EVIDENCE_RECORDS: readonly Evidence[] = [
  {
    id: 'ev-maya-01',
    sessionId: 'sim-maya-bus-prev',
    studentId: 'usr-student-1',
    taskId: 'tsk-bus-prev-01',
    artifactType: 'document',
    summary: 'Q3 Supplier SLA mitigation summary submitted by Maya Lin.',
    createdAt: '2026-09-18T11:45:00.000Z',
  },
  {
    id: 'ev-marcus-01',
    sessionId: 'sim-marcus-it-01',
    studentId: 'usr-student-2',
    taskId: 'tsk-it-01',
    artifactType: 'log',
    summary: 'Private diagnostic log submitted by Marcus Vance.',
    createdAt: '2026-10-02T12:10:00.000Z',
  },
  {
    id: 'ev-priya-01',
    sessionId: 'sim-priya-bus-01',
    studentId: 'usr-student-3',
    taskId: 'tsk-bus-01',
    artifactType: 'document',
    summary: 'Private vendor variance memo submitted by Priya Nair.',
    createdAt: '2026-10-03T16:35:00.000Z',
  },
];

/**
 * Private baseline assessment fixtures used to verify authorization and pre-release confidentiality.
 */
export const SEED_ASSESSMENTS: readonly Assessment[] = [
  {
    id: 'asm-maya-released',
    sessionId: 'sim-maya-bus-prev',
    studentId: 'usr-student-1',
    track: SimulationTrack.Business,
    totalScore: 88,
    maxScore: 100,
    competencyScores: {
      'comp-bus-analysis': 44,
      'comp-bus-comms': 44,
    },
    evaluatedAt: '2026-09-19T15:00:00.000Z',
    evaluatorId: 'usr-teacher-1',
    scoreReleased: true,
  },
  {
    id: 'asm-maya-confidential',
    sessionId: 'sim-maya-it-prev',
    studentId: 'usr-student-1',
    track: SimulationTrack.IT,
    totalScore: 79,
    maxScore: 100,
    competencyScores: {
      'comp-it-triage': 40,
      'comp-it-comms': 39,
    },
    evaluatedAt: '2026-09-26T11:00:00.000Z',
    evaluatorId: 'usr-teacher-1',
    scoreReleased: false,
  },
  {
    id: 'asm-priya-01',
    sessionId: 'sim-priya-bus-01',
    studentId: 'usr-student-3',
    track: SimulationTrack.Business,
    totalScore: 84,
    maxScore: 100,
    competencyScores: {
      'comp-bus-analysis': 42,
      'comp-bus-comms': 42,
    },
    evaluatedAt: '2026-10-04T10:00:00.000Z',
    evaluatorId: 'usr-teacher-2',
    scoreReleased: true,
  },
];

/**
 * Private baseline feedback fixtures used to verify authorization boundaries.
 */
export const SEED_FEEDBACK: readonly Feedback[] = [
  {
    id: 'fb-maya-released',
    assessmentId: 'asm-maya-released',
    sessionId: 'sim-maya-bus-prev',
    authorId: 'usr-teacher-1',
    summary:
      'Strong vendor escalation rationale with well-structured financial impact notes.',
    strengths: ['Clear risk prioritization', 'Concise stakeholder tone'],
    growthAreas: ['Quantify fallback shipping lead times earlier'],
    createdAt: '2026-09-19T15:10:00.000Z',
  },
  {
    id: 'fb-maya-confidential',
    assessmentId: 'asm-maya-confidential',
    sessionId: 'sim-maya-it-prev',
    authorId: 'usr-teacher-1',
    summary: 'Internal draft instructor note pending final moderation release.',
    strengths: ['Accurate routing'],
    growthAreas: ['Add diagnostic timestamps'],
    createdAt: '2026-09-26T11:15:00.000Z',
  },
  {
    id: 'fb-priya-01',
    assessmentId: 'asm-priya-01',
    sessionId: 'sim-priya-bus-01',
    authorId: 'usr-teacher-2',
    summary: 'Clear prioritization of supplier SLA risks with concise executive framing.',
    strengths: ['Quantified margin impact accurately', 'Clear escalation timeline'],
    growthAreas: ['Include contingency buffer assumptions in appendix'],
    createdAt: '2026-10-04T10:05:00.000Z',
  },
];
