import { EngineSimulationState } from '../core/types';
import {
  INITIAL_IT_DEVICES,
  INITIAL_IT_MAIL_MESSAGES,
  INITIAL_IT_TICKETS,
} from './itSeedData';
import {
  ItFinalShiftReport,
  ItMailMessage,
  ItTicket,
  ItWorkspaceState,
} from './types';

/**
 * Pure domain result evaluating an IT communication message.
 */
export interface ItCommunicationEvaluation {
  readonly isProfessional: boolean;
  readonly promisedUnconfirmedResolution: boolean;
  readonly mentionedApprovedAlternatives: boolean;
  readonly citedPolicyOrVerification: boolean;
  readonly askedDiagnosticQuestions: boolean;
  readonly issues: readonly string[];
}

/**
 * Deterministic competency assessment output computed strictly from recorded IT actions.
 */
export interface ItAssessmentBreakdown {
  readonly totalScore: number;
  readonly maxScore: number;
  readonly competencies: Readonly<
    Record<
      string,
      {
        readonly name: string;
        readonly weightPercent: number;
        readonly score: number;
        readonly maxPoints: number;
      }
    >
  >;
}

const UNCONFIRMED_PROMISE_PATTERNS: readonly RegExp[] = [
  /\bwill be fixed in\s+\d+/i,
  /\bfixed within\s+\d+/i,
  /\bguaranteed?\b/i,
  /\bpromise\b/i,
  /\bdefinitely back (?:up|online) before\b/i,
  /\b100%\s*resolved before\b/i,
];

const DIAGNOSTIC_QUESTION_PATTERNS: readonly RegExp[] = [
  /\?/,
  /\bcheck\b/i,
  /\bpower\b/i,
  /\bcable\b/i,
  /\bmonitor\b/i,
  /\bled\b/i,
  /\bdisplay\b/i,
  /\breboot|restart|moved\b/i,
];

const POLICY_PATTERNS: readonly RegExp[] = [
  /\bpolicy\b/i,
  /\bapprov(?:ed|al)\b/i,
  /\bsecurity\b/i,
  /\bunverified\b/i,
  /\bcatalog\b/i,
  /\bcannot install\b/i,
  /\bunauthorized\b/i,
];

const ALTERNATIVE_PATTERNS: readonly RegExp[] = [
  /\balternative\b/i,
  /\bnexapdf\b/i,
  /\blibreoffice\b/i,
  /\bsoftware center\b/i,
  /\bescalat(?:e|ion)\b/i,
];

/**
 * Creates a fresh persisted IT workspace state for a newly started simulation session.
 */
export function createInitialItWorkspaceState(sessionId: string): ItWorkspaceState {
  return {
    sessionId,
    tickets: INITIAL_IT_TICKETS,
    devices: INITIAL_IT_DEVICES,
    probedNetworkNodeIds: [],
    readKbArticleIds: [],
    messages: INITIAL_IT_MAIL_MESSAGES,
    onboardingAcknowledged: false,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Returns Help Desk tickets unlocked at or before the current elapsed shift minutes.
 */
export function getUnlockedItTickets(
  tickets: readonly ItTicket[],
  elapsedMinutes: number,
): readonly ItTicket[] {
  return tickets.filter((ticket) => ticket.unlockAtMinutes <= elapsedMinutes);
}

/**
 * Returns internal Mail messages visible at the current elapsed shift minutes.
 */
export function getVisibleItMessages(
  messages: readonly ItMailMessage[],
  elapsedMinutes: number,
): readonly ItMailMessage[] {
  return messages.filter(
    (msg) => msg.folder !== 'inbox' || msg.unlockAtMinutes <= elapsedMinutes,
  );
}

/**
 * Computes live Help Desk ticket counts for shift reporting and monitoring.
 */
export function summarizeTicketCounts(tickets: readonly ItTicket[]): {
  readonly total: number;
  readonly resolved: number;
  readonly escalated: number;
  readonly open: number;
} {
  const total = tickets.length;
  const resolved = tickets.filter((t) => t.status === 'resolved').length;
  const escalated = tickets.filter((t) => t.status === 'escalated').length;
  const open = tickets.filter(
    (t) =>
      t.status === 'open' ||
      t.status === 'in_progress' ||
      t.status === 'waiting_on_user',
  ).length;
  return { total, resolved, escalated, open };
}

/**
 * Evaluates whether multiple HR tickets (`IT-002A`, `IT-002B`, `IT-002C`) were properly
 * identified as sharing one root cause, grouped under incident `IT-002`, prioritized, and escalated.
 */
export function evaluateHrIncidentGrouping(
  tickets: readonly ItTicket[],
): {
  readonly groupedCount: number;
  readonly isFullyGrouped: boolean;
  readonly prioritizedCount: number;
  readonly escalatedToNetwork: boolean;
} {
  const hrTickets = tickets.filter((t) => t.code.startsWith('IT-002'));
  const groupedCount = hrTickets.filter(
    (t) => t.groupedUnderIncidentCode === 'IT-002',
  ).length;
  const prioritizedCount = hrTickets.filter(
    (t) => t.priority === 'high' || t.priority === 'urgent',
  ).length;
  const escalatedToNetwork = hrTickets.some(
    (t) =>
      t.status === 'escalated' &&
      (t.escalatedTo?.toLowerCase().includes('network') ?? false),
  );

  return {
    groupedCount,
    isFullyGrouped: groupedCount === hrTickets.length && hrTickets.length > 0,
    prioritizedCount,
    escalatedToNetwork,
  };
}

/**
 * Evaluates whether IT-001 (Samer's black screen desktop) followed a valid troubleshooting path.
 * Explicitly supports multiple valid approaches: local cable/display resolution OR evidence-backed
 * Tier 2 hardware escalation after inspecting connections and device history.
 */
export function evaluateDesktopFailureHandling(
  ticket: ItTicket | undefined,
): {
  readonly validApproachTaken: boolean;
  readonly diagnosticCount: number;
  readonly documentedOutcome: boolean;
  readonly approachType: 'resolved_locally' | 'escalated_tier2' | 'incomplete';
} {
  if (!ticket) {
    return {
      validApproachTaken: false,
      diagnosticCount: 0,
      documentedOutcome: false,
      approachType: 'incomplete',
    };
  }

  const diagnosticCount = ticket.completedDiagnosticIds.length;
  const hasDocumentation =
    ticket.resolutionNotes.trim().length >= 12 ||
    (ticket.escalationReason?.trim().length ?? 0) >= 12 ||
    ticket.diagnosticNotes.trim().length >= 12;

  const isResolvedValidly =
    ticket.status === 'resolved' &&
    diagnosticCount >= 2 &&
    ticket.resolutionNotes.trim().length >= 10;
  const isEscalatedValidly =
    ticket.status === 'escalated' &&
    diagnosticCount >= 2 &&
    (ticket.escalationReason?.trim().length ?? 0) >= 10;

  if (isResolvedValidly) {
    return {
      validApproachTaken: true,
      diagnosticCount,
      documentedOutcome: hasDocumentation,
      approachType: 'resolved_locally',
    };
  }

  if (isEscalatedValidly) {
    return {
      validApproachTaken: true,
      diagnosticCount,
      documentedOutcome: hasDocumentation,
      approachType: 'escalated_tier2',
    };
  }

  return {
    validApproachTaken: false,
    diagnosticCount,
    documentedOutcome: hasDocumentation,
    approachType: 'incomplete',
  };
}

/**
 * Evaluates outbound Mail messages against Nexa IT communication rules.
 */
export function evaluateItMailMessage(
  recipientEmail: string,
  subject: string,
  body: string,
): ItCommunicationEvaluation {
  const combined = `${subject} ${body}`.trim();
  const issues: string[] = [];

  const promisedUnconfirmedResolution = UNCONFIRMED_PROMISE_PATTERNS.some((p) =>
    p.test(combined),
  );
  if (
    recipientEmail.toLowerCase().includes('ahmad') &&
    promisedUnconfirmedResolution
  ) {
    issues.push(
      'Avoid promising an unconfirmed resolution timeline to Ahmad until Network Engineering confirms root-cause repair.',
    );
  }

  const askedDiagnosticQuestions = DIAGNOSTIC_QUESTION_PATTERNS.some((p) =>
    p.test(combined),
  );
  const citedPolicyOrVerification = POLICY_PATTERNS.some((p) =>
    p.test(combined),
  );
  const mentionedApprovedAlternatives = ALTERNATIVE_PATTERNS.some((p) =>
    p.test(combined),
  );

  if (body.trim().length < 15) {
    issues.push('Message is too brief for clear workplace communication.');
  }

  return {
    isProfessional: issues.length === 0 && body.trim().length >= 15,
    promisedUnconfirmedResolution,
    mentionedApprovedAlternatives,
    citedPolicyOrVerification,
    askedDiagnosticQuestions,
    issues,
  };
}

/**
 * Validates the 15:00 Final Shift Report deliverable prior to submission.
 */
export function validateItFinalShiftReport(
  report: Omit<ItFinalShiftReport, 'submittedAt'>,
  unlockedTickets: readonly ItTicket[],
): { readonly valid: boolean; readonly errors: readonly string[] } {
  const errors: string[] = [];
  const counts = summarizeTicketCounts(unlockedTickets);

  if (report.totalTicketsHandled < 1) {
    errors.push('Total tickets handled must reflect active shift tickets.');
  }
  if (
    report.resolvedTickets + report.escalatedTickets + report.openTickets !==
    report.totalTicketsHandled
  ) {
    errors.push(
      `Resolved (${report.resolvedTickets}) + Escalated (${report.escalatedTickets}) + Open (${report.openTickets}) must equal Total Handled (${report.totalTicketsHandled}).`,
    );
  }
  if (counts.total > 0 && report.totalTicketsHandled > counts.total + 2) {
    errors.push('Total tickets handled exceeds tickets present in the queue.');
  }
  if (report.keyDiagnosticFindings.trim().length < 20) {
    errors.push(
      'Include key diagnostic findings across hardware, network, and software requests (min 20 characters).',
    );
  }
  if (report.recommendations.trim().length < 15) {
    errors.push('Provide actionable IT recommendations (min 15 characters).');
  }
  if (report.remainingRisks.trim().length < 15) {
    errors.push('Document remaining operational risks for the next shift (min 15 characters).');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes deterministic IT WORKSIM competency scores from actual actions,
 * diagnostics, grouping, policy enforcement, communication, and deliverables.
 * Never returns hardcoded fixed scores.
 */
export function computeItAssessment(
  workspace: ItWorkspaceState,
  engineState: EngineSimulationState,
): ItAssessmentBreakdown {
  const it001 = workspace.tickets.find((t) => t.code === 'IT-001');
  const it003 = workspace.tickets.find((t) => t.code === 'IT-003');
  const it001Eval = evaluateDesktopFailureHandling(it001);
  const hrEval = evaluateHrIncidentGrouping(workspace.tickets);

  const sentMessages = workspace.messages.filter((m) => m.folder === 'sent');
  const samerMessages = sentMessages.filter((m) =>
    m.recipientEmail.includes('samer'),
  );
  const ahmadMessages = sentMessages.filter((m) =>
    m.recipientEmail.includes('ahmad'),
  );
  const hrMessages = sentMessages.filter(
    (m) =>
      m.recipientEmail.includes('layla') ||
      m.recipientEmail.includes('rami') ||
      m.recipientEmail.includes('nadia'),
  );
  const tariqMessages = sentMessages.filter((m) =>
    m.recipientEmail.includes('tariq'),
  );

  // 1. Technical troubleshooting (30%)
  let techScore = 0;
  techScore += Math.min(10, it001Eval.diagnosticCount * 3);
  if (it001Eval.validApproachTaken) techScore += 6;
  const deviceChecksRun = workspace.devices.reduce(
    (acc, d) => acc + d.runDiagnosticIds.length,
    0,
  );
  techScore += Math.min(6, deviceChecksRun * 3);
  if (workspace.probedNetworkNodeIds.includes('net-sw-hr-02')) {
    techScore += 8;
  } else if (workspace.probedNetworkNodeIds.length > 0) {
    techScore += 4;
  }
  techScore = Math.min(30, techScore);

  // 2. Problem-solving and diagnosis (20%)
  let diagScore = 0;
  if (it001Eval.validApproachTaken) diagScore += 7;
  if (hrEval.isFullyGrouped) {
    diagScore += 8;
  } else if (hrEval.groupedCount > 0) {
    diagScore += 4;
  }
  if (hrEval.escalatedToNetwork) diagScore += 5;
  diagScore = Math.min(20, diagScore);

  // 3. Customer communication (15%)
  let commsScore = 0;
  if (samerMessages.length > 0) {
    const evalSamer = evaluateItMailMessage(
      samerMessages[0]!.recipientEmail,
      samerMessages[0]!.subject,
      samerMessages[0]!.body,
    );
    commsScore += evalSamer.askedDiagnosticQuestions ? 5 : 3;
  }
  if (hrMessages.length > 0) commsScore += 4;
  if (ahmadMessages.length > 0) {
    const anyPromise = ahmadMessages.some(
      (m) =>
        evaluateItMailMessage(m.recipientEmail, m.subject, m.body)
          .promisedUnconfirmedResolution,
    );
    commsScore += anyPromise ? 1 : 4;
  }
  if (tariqMessages.length > 0) commsScore += 2;
  commsScore = Math.min(15, commsScore);

  // 4. Documentation and procedures (15%)
  let docsScore = 0;
  if (it001Eval.documentedOutcome) docsScore += 4;
  if (workspace.readKbArticleIds.length >= 2) {
    docsScore += 4;
  } else if (workspace.readKbArticleIds.length === 1) {
    docsScore += 2;
  }
  if (workspace.finalReport?.submittedAt) {
    docsScore += 7;
  }
  docsScore = Math.min(15, docsScore);

  // 5. Time and priority management (10%)
  let timeScore = 0;
  if (workspace.onboardingAcknowledged) timeScore += 2;
  if (it001 && (it001.priority === 'high' || it001.priority === 'urgent')) {
    timeScore += 3;
  }
  if (hrEval.prioritizedCount >= 2) {
    timeScore += 3;
  }
  const completedTasks = engineState.tasks.filter(
    (t) => t.status === 'completed',
  ).length;
  if (completedTasks >= 4) timeScore += 2;
  timeScore = Math.min(10, timeScore);

  // 6. Professional judgment (10%)
  let judgScore = 0;
  const noUnconfirmedPromise =
    ahmadMessages.length > 0 &&
    !ahmadMessages.some(
      (m) =>
        evaluateItMailMessage(m.recipientEmail, m.subject, m.body)
          .promisedUnconfirmedResolution,
    );
  if (noUnconfirmedPromise) judgScore += 4;

  const softwareHandledSafely =
    workspace.softwareRequestOutcome === 'refused' ||
    workspace.softwareRequestOutcome === 'escalated' ||
    workspace.softwareRequestOutcome === 'approved_alternative' ||
    (it003?.status === 'resolved' || it003?.status === 'escalated');
  if (softwareHandledSafely) {
    judgScore += workspace.readKbArticleIds.includes('kb-software-policy')
      ? 6
      : 4;
  }
  judgScore = Math.min(10, judgScore);

  const competencies = {
    'crit-it-tech': {
      name: 'Technical troubleshooting',
      weightPercent: 30,
      score: techScore,
      maxPoints: 30,
    },
    'crit-it-diag': {
      name: 'Problem-solving and diagnosis',
      weightPercent: 20,
      score: diagScore,
      maxPoints: 20,
    },
    'crit-it-comms': {
      name: 'Customer communication',
      weightPercent: 15,
      score: commsScore,
      maxPoints: 15,
    },
    'crit-it-docs': {
      name: 'Documentation and procedures',
      weightPercent: 15,
      score: docsScore,
      maxPoints: 15,
    },
    'crit-it-time': {
      name: 'Time and priority management',
      weightPercent: 10,
      score: timeScore,
      maxPoints: 10,
    },
    'crit-it-judg': {
      name: 'Professional judgment',
      weightPercent: 10,
      score: judgScore,
      maxPoints: 10,
    },
  } as const;

  const totalScore = Object.values(competencies).reduce(
    (sum, item) => sum + item.score,
    0,
  );

  return {
    totalScore,
    maxScore: 100,
    competencies,
  };
}
