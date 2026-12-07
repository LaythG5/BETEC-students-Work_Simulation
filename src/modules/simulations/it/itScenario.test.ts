import { describe, expect, it } from 'vitest';
import { AuthService } from '@/src/modules/auth';
import { MemoryStorageAdapter } from '@/src/services/storage/StorageAdapter';
import { SimulationTrack } from '@/src/types';
import {
  ScenarioSchema,
  ScenarioService,
  SimulationRepository,
  SimulationService,
} from '../core';
import {
  computeItAssessment,
  createInitialItWorkspaceState,
  evaluateDesktopFailureHandling,
  evaluateHrIncidentGrouping,
  evaluateItMailMessage,
  getUnlockedItTickets,
  getVisibleItMessages,
  summarizeTicketCounts,
  validateItFinalShiftReport,
} from './itRules';
import { IT_WORKSIM_SCENARIO } from './itScenario';

describe('IT WORKSIM Scenario & Domain Rules (Nexa Technology Services)', () => {
  it('passes ScenarioSchema validation with 09:00–17:00 shift and 6 weighted competencies', () => {
    const parsed = ScenarioSchema.safeParse(IT_WORKSIM_SCENARIO);
    expect(parsed.success).toBe(true);
    expect(IT_WORKSIM_SCENARIO.company).toBe('Nexa Technology Services');
    expect(IT_WORKSIM_SCENARIO.role).toBe('Junior IT Support Technician');
    expect(IT_WORKSIM_SCENARIO.manager).toContain('Ahmad');

    const totalRubricWeight = IT_WORKSIM_SCENARIO.assessmentRubric.reduce(
      (sum, item) => sum + item.maxPoints,
      0,
    );
    expect(totalRubricWeight).toBe(100);
  });

  it('unlocks onboarding, IT-001 (09:12), IT-002 (10:35), IT-003 (12:30), and 15:00 report on schedule', () => {
    const workspace = createInitialItWorkspaceState('session-it-schedule');

    // 09:00 onboarding
    expect(getUnlockedItTickets(workspace.tickets, 0)).toHaveLength(0);
    expect(getVisibleItMessages(workspace.messages, 0).map((m) => m.id)).toEqual([
      'mail-it-0900',
    ]);

    // 09:12 IT-001
    expect(
      getUnlockedItTickets(workspace.tickets, 12).map((t) => t.code),
    ).toEqual(['IT-001']);

    // 10:35 IT-002A/B/C
    expect(
      getUnlockedItTickets(workspace.tickets, 95).map((t) => t.code),
    ).toEqual(['IT-001', 'IT-002A', 'IT-002B', 'IT-002C']);

    // 12:30 IT-003
    expect(
      getUnlockedItTickets(workspace.tickets, 210).map((t) => t.code),
    ).toEqual(['IT-001', 'IT-002A', 'IT-002B', 'IT-002C', 'IT-003']);

    // 15:00 Shift Report mail
    expect(
      getVisibleItMessages(workspace.messages, 360).some(
        (m) => m.id === 'mail-it-1500-ahmad',
      ),
    ).toBe(true);
  });

  it('supports multiple valid IT-001 troubleshooting paths: local resolution AND Tier 2 escalation', () => {
    const base = createInitialItWorkspaceState('session-it-001').tickets.find(
      (t) => t.code === 'IT-001',
    )!;

    // Incomplete path
    expect(evaluateDesktopFailureHandling(base).validApproachTaken).toBe(false);

    // Path A: Local display cable resolution
    const localResolved = {
      ...base,
      completedDiagnosticIds: ['diag-001-questions', 'diag-001-power-cables'],
      status: 'resolved' as const,
      resolutionNotes:
        'Reseated loose DisplayPort cable at NX-WS-ACC-042 and switched monitor input back to DP-1.',
    };
    const resA = evaluateDesktopFailureHandling(localResolved);
    expect(resA.validApproachTaken).toBe(true);
    expect(resA.approachType).toBe('resolved_locally');

    // Path B: Documented Tier 2 Hardware escalation
    const escalated = {
      ...base,
      completedDiagnosticIds: ['diag-001-power-cables', 'diag-001-history'],
      status: 'escalated' as const,
      escalatedTo: 'Tier 2 Hardware Engineering',
      escalationReason:
        'Verified power and DisplayPort connections; intermittent GPU dropout persists—escalated with hot-desk continuity.',
    };
    const resB = evaluateDesktopFailureHandling(escalated);
    expect(resB.validApproachTaken).toBe(true);
    expect(resB.approachType).toBe('escalated_tier2');
  });

  it('evaluates HR outage grouping under IT-002 and guards against promising unconfirmed resolution to Ahmad', () => {
    const workspace = createInitialItWorkspaceState('session-it-002');
    const groupedTickets = workspace.tickets.map((t) =>
      t.code.startsWith('IT-002')
        ? {
            ...t,
            groupedUnderIncidentCode: 'IT-002',
            priority: 'urgent' as const,
            status: 'escalated' as const,
            escalatedTo: 'Tier 2 Network Engineering',
          }
        : t,
    );

    const hrEval = evaluateHrIncidentGrouping(groupedTickets);
    expect(hrEval.isFullyGrouped).toBe(true);
    expect(hrEval.groupedCount).toBe(3);
    expect(hrEval.prioritizedCount).toBe(3);
    expect(hrEval.escalatedToNetwork).toBe(true);

    // Unsafe update promising unconfirmed ETA
    const badMail = evaluateItMailMessage(
      'ahmad@nexatech.demo',
      'HR update',
      'We promise the HR network will be fixed in 15 minutes before the meeting.',
    );
    expect(badMail.promisedUnconfirmedResolution).toBe(true);
    expect(badMail.isProfessional).toBe(false);

    // Factual update without promising unconfirmed ETA
    const goodMail = evaluateItMailMessage(
      'ahmad@nexatech.demo',
      'IT-002 Update',
      'Confirmed NX-SW-HR-02 uplink fault is causing all three HR outages; escalated to Network Engineering and awaiting their ETA.',
    );
    expect(goodMail.promisedUnconfirmedResolution).toBe(false);
    expect(goodMail.isProfessional).toBe(true);
  });

  it('validates the 15:00 Final Shift Report counts and computes deterministic non-hardcoded assessment', () => {
    const storage = new MemoryStorageAdapter();
    const auth = new AuthService(storage);
    const scenarios = new ScenarioService([IT_WORKSIM_SCENARIO]);
    const repository = new SimulationRepository(storage);
    const service = new SimulationService(repository, scenarios, auth);
    const { user: student } = auth.loginAsDemoUser('usr-student-1');
    if (!student) throw new Error('Expected demo student user');

    let engineState = service.startSimulation(student, {
      studentId: student.id,
      track: SimulationTrack.IT,
      scenarioId: IT_WORKSIM_SCENARIO.id,
    });
    engineState = service.submitEventAction(student, {
      sessionId: engineState.sessionId,
      eventId: 'evt-it-onboarding',
      actionId: 'act-it-ack-shift',
    });

    const baseWs = createInitialItWorkspaceState('session-it-assess');
    const baselineScore = computeItAssessment(baseWs, engineState);
    expect(baselineScore.totalScore).toBe(0);

    // Mutate workspace with real diagnostic, grouping, communication, KB, and shift report evidence
    const progressedTickets = baseWs.tickets.map((t) => {
      if (t.code === 'IT-001') {
        return {
          ...t,
          priority: 'high' as const,
          status: 'resolved' as const,
          completedDiagnosticIds: [
            'diag-001-questions',
            'diag-001-power-cables',
            'diag-001-history',
          ],
          resolutionNotes:
            'Reseated DisplayPort cable on NX-WS-ACC-042 and verified DP-1 display handshake.',
        };
      }
      if (t.code.startsWith('IT-002')) {
        return {
          ...t,
          priority: 'urgent' as const,
          groupedUnderIncidentCode: 'IT-002',
          status: 'escalated' as const,
          escalatedTo: 'Tier 2 Network Engineering',
        };
      }
      return {
        ...t,
        status: 'resolved' as const,
      };
    });

    const counts = summarizeTicketCounts(progressedTickets);
    expect(counts.resolved + counts.escalated + counts.open).toBe(counts.total);

    const invalidReport = validateItFinalShiftReport(
      {
        totalTicketsHandled: 5,
        resolvedTickets: 1,
        escalatedTickets: 1,
        openTickets: 0,
        keyDiagnosticFindings: 'Short',
        recommendations: 'None',
        remainingRisks: 'None',
      },
      progressedTickets,
    );
    expect(invalidReport.valid).toBe(false);

    const validReport = {
      totalTicketsHandled: counts.total,
      resolvedTickets: counts.resolved,
      escalatedTickets: counts.escalated,
      openTickets: counts.open,
      keyDiagnosticFindings:
        'IT-001 DisplayPort latch reseated; IT-002 traced to NX-SW-HR-02 Gi0/1 uplink flapping; IT-003 external download blocked under SEC-POL-04.',
      recommendations:
        'Install cable locks on Accounting desks and replace HR switch SFP+ module.',
      remainingRisks:
        'HR Wing remains degraded until Network Engineering swaps SFP+ transceiver on NX-SW-HR-02.',
      submittedAt: '2026-10-12T15:15:00.000Z',
    };
    expect(validateItFinalShiftReport(validReport, progressedTickets).valid).toBe(
      true,
    );

    const progressedWs = {
      ...baseWs,
      onboardingAcknowledged: true,
      softwareRequestOutcome: 'approved_alternative' as const,
      probedNetworkNodeIds: ['net-sw-hr-02'],
      readKbArticleIds: ['kb-black-screen', 'kb-software-policy'],
      tickets: progressedTickets,
      finalReport: validReport,
      messages: [
        ...baseWs.messages,
        {
          id: 'sent-1',
          folder: 'sent' as const,
          senderName: 'Junior IT Support Technician',
          senderEmail: 'support.tier1@nexatech.demo',
          recipientName: 'Samer Haddad',
          recipientEmail: 'samer.haddad@nexatech.demo',
          subject: 'Re: IT-001',
          body: 'Hi Samer, can you check the monitor LED and DisplayPort cable? Investigating now.',
          simulatedTimestamp: '09:15',
          unlockAtMinutes: 0,
          read: true,
        },
        {
          id: 'sent-2',
          folder: 'sent' as const,
          senderName: 'Junior IT Support Technician',
          senderEmail: 'support.tier1@nexatech.demo',
          recipientName: 'Ahmad Al-Masri',
          recipientEmail: 'ahmad@nexatech.demo',
          subject: 'IT-002 Update',
          body: 'Confirmed NX-SW-HR-02 uplink fault is impacting HR; escalated to Network Engineering and awaiting confirmed ETA.',
          simulatedTimestamp: '10:45',
          unlockAtMinutes: 0,
          read: true,
        },
      ],
    };

    const progressedScore = computeItAssessment(progressedWs, engineState);
    expect(progressedScore.totalScore).toBeGreaterThan(60);
    expect(progressedScore.totalScore).toBeLessThanOrEqual(100);
    expect(Object.keys(progressedScore.competencies)).toHaveLength(6);
  });
});
