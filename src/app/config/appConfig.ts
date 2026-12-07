import { SimulationTrack, UserRole } from '@/src/types';

/**
 * Namespaced persistence keys for WORKSIM's LocalStorage-backed demo store.
 */
export const STORAGE_KEYS = {
  AUTH_SESSION: 'worksim.auth.session.v1',
  DEMO_USERS: 'worksim.demo.users.v1',
  STUDENT_PROFILES: 'worksim.demo.student_profiles.v1',
  TEACHER_PROFILES: 'worksim.demo.teacher_profiles.v1',
  CLASS_GROUPS: 'worksim.demo.class_groups.v1',
  SIMULATION_SESSIONS: 'worksim.demo.simulation_sessions.v1',
  SIMULATION_ENGINE_STATES: 'worksim.engine.states.v1',
  IT_WORKSPACE_STATES: 'worksim.it.workspace.v1',
  BUSINESS_WORKSPACE_STATES: 'worksim.business.workspace.v1',
  ASSESSMENT_REVIEWS: 'worksim.assessment.reviews.v1',
  ASSESSMENT_AUDIT_LOG: 'worksim.assessment.audit_log.v1',
  AUDIT_LOG: 'worksim.demo.audit_log.v1',
} as const;

/**
 * Default demonstration session lifetime in milliseconds (8 hours).
 */
export const DEMO_SESSION_TTL_MS = 8 * 60 * 60 * 1000;

/**
 * Default landing route for each authenticated platform role.
 */
export const ROLE_HOME_ROUTE: Readonly<Record<UserRole, string>> = {
  [UserRole.Student]: '/student',
  [UserRole.Teacher]: '/teacher',
  [UserRole.Admin]: '/admin',
};

/**
 * Track metadata used across dashboards, student portal track selection, and admin views.
 */
export const TRACK_CATALOG: Readonly<
  Record<
    SimulationTrack,
    {
      readonly title: string;
      readonly fictionalCompany: string;
      readonly defaultRole: string;
      readonly managerName: string;
      readonly summary: string;
      readonly expectations: readonly string[];
    }
  >
> = {
  [SimulationTrack.IT]: {
    title: 'IT WORKSIM',
    fictionalCompany: 'Nexa Technology Services',
    defaultRole: 'Junior IT Support Technician',
    managerName: 'Ahmad (IT Support Manager)',
    summary:
      'Step into an 09:00–17:00 IT support shift: triage help desk tickets, inspect device and network telemetry, follow approved policies, communicate with employees, and deliver your shift report.',
    expectations: [
      'Investigate hardware, connectivity, and policy evidence before deciding to resolve or escalate.',
      'Group correlated incident reports accurately and never promise unconfirmed resolution timelines.',
      'Consult the Knowledge Base before handling unapproved software installation requests.',
    ],
  },
  [SimulationTrack.Business]: {
    title: 'Business WORKSIM',
    fictionalCompany: 'Nexa Business Solutions',
    defaultRole: 'Junior Business Operations Associate',
    managerName: 'Sarah Mitchell (Finance & Operations Manager)',
    summary:
      'Manage an 09:00–17:00 business operations shift: build financial models with formulas, investigate expense anomalies and invoice discrepancies, evaluate investment proposals, and report to leadership.',
    expectations: [
      'Verify revenue, expenses, profit margins, and expense anomalies using spreadsheets and financial records.',
      'Compare purchase orders, invoices, and internal records without leaking confidential internal data.',
      'Support investment recommendations with quantified payback, cash-flow, and risk reasoning.',
    ],
  },
};
