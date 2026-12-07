import { z } from 'zod';

/**
 * Ticket workflow statuses in the Nexa Technology Services Help Desk.
 */
export type ItTicketStatus =
  | 'open'
  | 'in_progress'
  | 'waiting_on_user'
  | 'escalated'
  | 'resolved';

/**
 * Ticket urgency levels aligned with IT SLA tiers.
 */
export type ItTicketPriority = 'low' | 'medium' | 'high' | 'urgent';

/**
 * Device lifecycle state inside Device Manager.
 */
export type ItDeviceStatus =
  | 'available'
  | 'unavailable'
  | 'degraded'
  | 'maintenance';

/**
 * Network health classification in Network Monitor.
 */
export type NetworkHealthStatus = 'healthy' | 'warning' | 'critical' | 'offline';

/**
 * Interactive diagnostic check available on an IT ticket.
 */
export interface TicketDiagnosticAction {
  readonly id: string;
  readonly label: string;
  readonly finding: string;
  readonly category: 'question' | 'physical' | 'telemetry' | 'policy';
}

/**
 * Chronological work history item recorded inside a Help Desk ticket.
 */
export interface TicketWorkLogEntry {
  readonly id: string;
  readonly timestamp: string;
  readonly author: string;
  readonly note: string;
  readonly kind: 'intake' | 'diagnostic' | 'status' | 'escalation' | 'resolution' | 'grouping';
}

/**
 * Employee record linked to Help Desk tickets and Device Manager assets.
 */
export interface NexaEmployee {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly department: string;
  readonly email: string;
  readonly extension: string;
  readonly location: string;
  readonly assignedDeviceId?: string;
}

/**
 * Full Help Desk ticket record persisted per simulation session.
 */
export interface ItTicket {
  readonly id: string;
  readonly code: string;
  readonly subject: string;
  readonly description: string;
  readonly reporterId: string;
  readonly deviceId?: string;
  readonly unlockAtMinutes: number;
  readonly reportedAt: string;
  readonly status: ItTicketStatus;
  readonly priority: ItTicketPriority;
  readonly groupedUnderIncidentCode?: string;
  readonly availableDiagnostics: readonly TicketDiagnosticAction[];
  readonly completedDiagnosticIds: readonly string[];
  readonly diagnosticNotes: string;
  readonly resolutionNotes: string;
  readonly escalatedTo?: string;
  readonly escalationReason?: string;
  readonly workHistory: readonly TicketWorkLogEntry[];
}

/**
 * Hardware asset tracked inside Device Manager.
 */
export interface ItDeviceRecord {
  readonly id: string;
  readonly assetTag: string;
  readonly name: string;
  readonly deviceType: 'Desktop PC' | 'Laptop' | 'Network Switch' | 'Network Printer';
  readonly assignedEmployeeId?: string;
  readonly department: string;
  readonly operatingSystem: string;
  readonly hardwareSpecs: string;
  readonly connectionSummary: string;
  readonly status: ItDeviceStatus;
  readonly maintenanceHistory: readonly {
    readonly date: string;
    readonly summary: string;
    readonly technician: string;
  }[];
  readonly diagnosticChecks: readonly {
    readonly id: string;
    readonly label: string;
    readonly result: string;
  }[];
  readonly runDiagnosticIds: readonly string[];
}

/**
 * Network infrastructure node monitored inside Network Monitor.
 */
export interface NetworkNodeRecord {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly department: string;
  readonly ipAddress: string;
  readonly baseStatus: NetworkHealthStatus;
  readonly incidentStatusAtMinutes?: {
    readonly atMinutes: number;
    readonly status: NetworkHealthStatus;
    readonly warningMessage: string;
  };
  readonly diagnosticProbeLabel: string;
  readonly diagnosticProbeOutput: string;
}

/**
 * Department connectivity view in Network Monitor.
 */
export interface DepartmentConnectivityRecord {
  readonly department: string;
  readonly activeUsers: number;
  readonly baseStatus: NetworkHealthStatus;
  readonly incidentAtMinutes?: {
    readonly atMinutes: number;
    readonly status: NetworkHealthStatus;
    readonly summary: string;
  };
}

/**
 * Enterprise service monitored in Network Monitor.
 */
export interface MonitoredServiceRecord {
  readonly id: string;
  readonly name: string;
  readonly scope: string;
  readonly baseStatus: NetworkHealthStatus;
  readonly degradedAtMinutes?: {
    readonly atMinutes: number;
    readonly status: NetworkHealthStatus;
    readonly note: string;
  };
}

/**
 * Knowledge Base article guiding diagnostics, escalations, and approvals.
 */
export interface KnowledgeBaseArticle {
  readonly id: string;
  readonly category:
    | 'Troubleshooting Guides'
    | 'Approved Diagnostic Procedures'
    | 'IT Policies'
    | 'Escalation Procedures'
    | 'Software Approval Policy';
  readonly title: string;
  readonly summary: string;
  readonly steps: readonly string[];
  readonly approvedAlternatives?: readonly string[];
}

/**
 * Internal IT Mail message stored per simulation session.
 */
export interface ItMailMessage {
  readonly id: string;
  readonly folder: 'inbox' | 'sent' | 'drafts';
  readonly senderName: string;
  readonly senderEmail: string;
  readonly recipientName: string;
  readonly recipientEmail: string;
  readonly subject: string;
  readonly body: string;
  readonly simulatedTimestamp: string;
  readonly unlockAtMinutes: number;
  readonly relatedTicketCode?: string;
  readonly read: boolean;
}

/**
 * Final Shift Report prepared and submitted for Manager Ahmad at 15:00.
 */
export interface ItFinalShiftReport {
  readonly totalTicketsHandled: number;
  readonly resolvedTickets: number;
  readonly escalatedTickets: number;
  readonly openTickets: number;
  readonly keyDiagnosticFindings: string;
  readonly recommendations: string;
  readonly remainingRisks: string;
  readonly submittedAt?: string;
}

/**
 * Complete persisted workspace state for an IT WORKSIM session.
 */
export interface ItWorkspaceState {
  readonly sessionId: string;
  readonly tickets: readonly ItTicket[];
  readonly devices: readonly ItDeviceRecord[];
  readonly probedNetworkNodeIds: readonly string[];
  readonly readKbArticleIds: readonly string[];
  readonly messages: readonly ItMailMessage[];
  readonly onboardingAcknowledged: boolean;
  readonly softwareRequestOutcome?: 'refused' | 'escalated' | 'approved_alternative';
  readonly finalReport?: ItFinalShiftReport;
  readonly updatedAt: string;
}

/**
 * Zod schema validating persisted IT workspace records.
 */
export const ItWorkspaceStateSchema = z.object({
  sessionId: z.string().min(1),
  tickets: z.array(z.any()),
  devices: z.array(z.any()),
  probedNetworkNodeIds: z.array(z.string()),
  readKbArticleIds: z.array(z.string()),
  messages: z.array(z.any()),
  onboardingAcknowledged: z.boolean(),
  softwareRequestOutcome: z
    .enum(['refused', 'escalated', 'approved_alternative'])
    .optional(),
  finalReport: z
    .object({
      totalTicketsHandled: z.number().min(0),
      resolvedTickets: z.number().min(0),
      escalatedTickets: z.number().min(0),
      openTickets: z.number().min(0),
      keyDiagnosticFindings: z.string(),
      recommendations: z.string(),
      remainingRisks: z.string(),
      submittedAt: z.string().optional(),
    })
    .optional(),
  updatedAt: z.string(),
});
