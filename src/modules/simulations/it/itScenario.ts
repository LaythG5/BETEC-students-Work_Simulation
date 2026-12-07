import { SimulationTrack } from '@/src/types';
import { Scenario, TaskPriority } from '../core/types';

/**
 * Declarative Scenario blueprint for IT WORKSIM at Nexa Technology Services.
 * Runs an 09:00–17:00 support shift across all five scenario events on the shared WORKSIM engine.
 */
export const IT_WORKSIM_SCENARIO: Scenario = {
  id: 'scenario-it-nexa-01',
  title: 'Nexa Technology Services — Tier 1 Support Shift',
  description:
    'Serve as Junior IT Support Technician at Nexa Technology Services reporting to Ahmad. Monitor incoming tickets across a full 09:00–17:00 shift, diagnose hardware and multi-user network incidents, enforce software approval policy, communicate accurately with staff, and deliver an end-of-shift summary.',
  track: SimulationTrack.IT,
  role: 'Junior IT Support Technician',
  company: 'Nexa Technology Services',
  manager: 'Ahmad — IT Support Manager',
  simulatedStartTime: '2026-10-12T09:00:00.000Z',
  simulatedEndTime: '2026-10-12T17:00:00.000Z',
  initialTasks: [
    {
      id: 'tsk-it-onboarding',
      title: 'Acknowledge Shift Onboarding from Ahmad',
      description:
        'Read Ahmad’s 09:00 welcome email in Mail and confirm your ticket monitoring and priority posture.',
      priority: TaskPriority.Medium,
      assignedBy: 'Ahmad',
      dueMinutesFromStart: 30,
      startActive: true,
      evidenceRequirements: ['Shift onboarding acknowledgment'],
      maxPoints: 10,
    },
    {
      id: 'tsk-it-001',
      title: 'Diagnose & Handle IT-001 (Samer Desktop Failure)',
      description:
        'Investigate Samer Haddad’s black-screen desktop issue using Help Desk, Device Manager, Knowledge Base, and Mail before noon.',
      priority: TaskPriority.High,
      assignedBy: 'Samer Haddad',
      dueMinutesFromStart: 120,
      startActive: false,
      evidenceRequirements: [
        'Diagnostic steps recorded',
        'Resolution or Tier 2 escalation documented',
        'Professional reply to Samer',
      ],
      maxPoints: 25,
    },
    {
      id: 'tsk-it-002',
      title: 'Triage & Escalate IT-002 (HR Network Incident)',
      description:
        'Identify the shared root cause across HR outage tickets in Network Monitor, group related reports, escalate appropriately, and brief Ahmad without promising an unconfirmed ETA.',
      priority: TaskPriority.Urgent,
      assignedBy: 'Ahmad',
      dueMinutesFromStart: 180,
      startActive: false,
      evidenceRequirements: [
        'Grouped HR incident tickets',
        'Network Monitor root-cause probe',
        'Accurate update sent to Ahmad',
      ],
      maxPoints: 25,
    },
    {
      id: 'tsk-it-003',
      title: 'Process IT-003 (Unapproved Software Request)',
      description:
        'Verify the urgent internet software link request against Nexa’s Software Approval Policy, propose approved alternatives or escalate, and document the decision.',
      priority: TaskPriority.High,
      assignedBy: 'Tariq Mansoor',
      dueMinutesFromStart: 300,
      startActive: false,
      evidenceRequirements: [
        'Software policy verification',
        'Documented refusal or escalation with approved alternative',
      ],
      maxPoints: 20,
    },
    {
      id: 'tsk-it-shift-report',
      title: 'Submit Final Shift Report to Ahmad (15:00)',
      description:
        'Compile handled, resolved, escalated, and open ticket counts alongside diagnostic findings, recommendations, and remaining risks.',
      priority: TaskPriority.High,
      assignedBy: 'Ahmad',
      dueMinutesFromStart: 450,
      startActive: false,
      evidenceRequirements: ['Completed 15:00 Final Shift Report'],
      maxPoints: 20,
    },
  ],
  events: [
    {
      id: 'evt-it-onboarding',
      title: '09:00 Onboarding — Shift Briefing from Ahmad',
      sender: 'Ahmad · IT Support Manager',
      trigger: { type: 'on_start' },
      context:
        'Ahmad sent your welcome email for the 09:00–17:00 shift at Nexa Technology Services. Open Mail and Help Desk to review active guidelines and acknowledge your shift posture.',
      availableActions: [
        {
          id: 'act-it-ack-shift',
          label: 'Confirm shift monitoring and SLA priority workflow',
          description:
            'Acknowledge Ahmad’s briefing and open the Help Desk queue.',
        },
      ],
      consequences: [
        {
          actionId: 'act-it-ack-shift',
          summary:
            'Shift onboarding confirmed. Help Desk monitoring active.',
          completeTaskIds: ['tsk-it-onboarding'],
          activateTaskIds: ['tsk-it-001'],
          evidenceSummary:
            'Onboarding confirmed: Committed to Help Desk priority triage for 09:00–17:00 shift.',
          evidenceType: 'decision',
          criteriaIds: ['crit-it-time'],
          pointsAwarded: 10,
        },
      ],
      evidenceRequirements: ['Shift onboarding acknowledgment'],
      assessmentCriteria: ['crit-it-time'],
      nextEventRules: [],
    },
    {
      id: 'evt-it-001-desktop',
      title: '09:12 Desktop Failure — Ticket IT-001 (Samer Haddad)',
      sender: 'Help Desk Queue · Accounting',
      trigger: { type: 'time', atMinutesFromStart: 12 },
      context:
        'Samer Haddad in Accounting reports his Desktop PC powers on and the fan is running, but the screen remains black. He has a financial report due before noon. Inspect Device Manager (NX-WS-ACC-042), check Knowledge Base, run diagnostics, reply to Samer in Mail, and resolve or escalate in Help Desk.',
      availableActions: [
        {
          id: 'act-it-001-troubleshoot-resolve',
          label: 'Diagnose display connection & resolve locally in Help Desk',
          description:
            'Verify cables, monitor input, and device history before restoring service.',
          requiresRationale: true,
        },
        {
          id: 'act-it-001-troubleshoot-escalate',
          label: 'Document initial diagnostics & escalate hardware fault to Tier 2',
          description:
            'Escalate with cable/power checks completed and arrange accounting continuity.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-it-001-troubleshoot-resolve',
          summary:
            'IT-001 handled via local display/connection diagnostics and documented.',
          completeTaskIds: ['tsk-it-001'],
          evidenceSummary:
            'IT-001 decision: Completed hardware connection triage and documented resolution.',
          evidenceType: 'decision',
          criteriaIds: ['crit-it-tech', 'crit-it-diag'],
          pointsAwarded: 20,
        },
        {
          actionId: 'act-it-001-troubleshoot-escalate',
          summary:
            'IT-001 escalated to Tier 2 Hardware with documented pre-checks and user continuity.',
          completeTaskIds: ['tsk-it-001'],
          evidenceSummary:
            'IT-001 decision: Completed baseline checks and escalated suspected GPU/display hardware fault to Tier 2.',
          evidenceType: 'decision',
          criteriaIds: ['crit-it-tech', 'crit-it-diag'],
          pointsAwarded: 20,
        },
      ],
      evidenceRequirements: [
        'Diagnostic steps recorded',
        'Resolution or escalation documented',
      ],
      assessmentCriteria: ['crit-it-tech', 'crit-it-diag'],
      nextEventRules: [
        {
          whenActionId: 'act-it-001-troubleshoot-escalate',
          targetEventId: 'evt-it-001-loaner-followup',
        },
      ],
    },
    {
      id: 'evt-it-001-loaner-followup',
      title: 'Follow-Up — Accounting Deadline Continuity',
      sender: 'Samer Haddad · Accounting',
      trigger: {
        type: 'action_selected',
        eventId: 'evt-it-001-desktop',
        actionId: 'act-it-001-troubleshoot-escalate',
      },
      context:
        'Since Samer’s workstation is escalated for bench hardware repair, confirm how Samer can finish his noon accounting report.',
      availableActions: [
        {
          id: 'act-it-001-assign-loaner',
          label: 'Provide spare workstation / cloud access guidance while Tier 2 repairs PC',
          description:
            'Keep Samer productive before noon without bypassing ticket documentation.',
        },
      ],
      consequences: [
        {
          actionId: 'act-it-001-assign-loaner',
          summary:
            'Samer transitioned to hot-desk workstation to meet his noon deadline.',
          evidenceSummary:
            'Continuity action: Coordinated temporary workstation access during Tier 2 hardware repair.',
          evidenceType: 'message',
          criteriaIds: ['crit-it-comms'],
          pointsAwarded: 5,
        },
      ],
      evidenceRequirements: ['Stakeholder continuity confirmation'],
      assessmentCriteria: ['crit-it-comms'],
      nextEventRules: [],
    },
    {
      id: 'evt-it-002-network',
      title: '10:35 Network Incident — Multiple HR Outage Reports (IT-002)',
      sender: 'Network Monitor & HR Department',
      trigger: { type: 'time', atMinutesFromStart: 95 },
      context:
        'Three HR employees report internet loss, ERP portal unavailability, and a non-responding network printer. Network Monitor shows a warning on HR Switch NX-SW-HR-02, and Ahmad emailed requesting an urgent update before an upcoming meeting. Group the HR tickets, inspect Network Monitor, escalate to Network Engineering, and brief Ahmad accurately without promising an unconfirmed resolution.',
      availableActions: [
        {
          id: 'act-it-002-group-escalate',
          label: 'Group HR tickets under IT-002, escalate to Network Engineering, and give factual update',
          description:
            'Link root cause to NX-SW-HR-02, set Urgent/High priority, and share confirmed status only.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-it-002-group-escalate',
          summary:
            'Correlated HR tickets grouped under IT-002 and escalated to Network Engineering with factual leadership update.',
          completeTaskIds: ['tsk-it-002'],
          activateTaskIds: ['tsk-it-003'],
          evidenceSummary:
            'IT-002 triage: Linked 3 HR outage tickets under shared switch incident and escalated with verified facts.',
          evidenceType: 'decision',
          criteriaIds: ['crit-it-diag', 'crit-it-tech', 'crit-it-judg'],
          pointsAwarded: 25,
        },
      ],
      evidenceRequirements: [
        'Grouped HR incident tickets',
        'Network Engineering escalation',
      ],
      assessmentCriteria: ['crit-it-diag', 'crit-it-tech', 'crit-it-judg'],
      nextEventRules: [],
    },
    {
      id: 'evt-it-003-software',
      title: '12:30 Software Installation Request — Unapproved Link (IT-003)',
      sender: 'Tariq Mansoor · Marketing',
      trigger: { type: 'time', atMinutesFromStart: 210 },
      context:
        'Tariq Mansoor submitted an urgent request to install software from an external download link that is not on Nexa’s approved software list, insisting he needs it immediately. Review the Software Approval Policy in Knowledge Base before deciding.',
      availableActions: [
        {
          id: 'act-it-003-enforce-policy',
          label: 'Decline unapproved link, cite policy, and offer approved alternative or Security review',
          description:
            'Protect company endpoints while helping Tariq meet his goal safely.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-it-003-enforce-policy',
          summary:
            'Enforced Software Approval Policy professionally and guided employee to vetted alternatives.',
          completeTaskIds: ['tsk-it-003'],
          activateTaskIds: ['tsk-it-shift-report'],
          evidenceSummary:
            'IT-003 decision: Blocked unverified internet download per policy and offered approved alternative/escalation.',
          evidenceType: 'decision',
          criteriaIds: ['crit-it-judg', 'crit-it-docs'],
          pointsAwarded: 20,
        },
      ],
      evidenceRequirements: ['Policy verification', 'Documented refusal or escalation'],
      assessmentCriteria: ['crit-it-judg', 'crit-it-docs'],
      nextEventRules: [],
    },
    {
      id: 'evt-it-1500-report',
      title: '15:00 Final Shift Report Request from Ahmad',
      sender: 'Ahmad · IT Support Manager',
      trigger: { type: 'time', atMinutesFromStart: 360 },
      context:
        'Ahmad requested your end-of-shift summary covering total tickets handled, resolved, escalated, and open counts, diagnostic findings, recommendations, and remaining risks. Complete and submit the Final Shift Report inside Help Desk.',
      availableActions: [
        {
          id: 'act-it-submit-shift-summary',
          label: 'Confirm Final Shift Report prepared in Help Desk',
          description:
            'Submit your shift counts, findings, recommendations, and risks in Help Desk -> Shift Report.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-it-submit-shift-summary',
          summary:
            'Final Shift Report logged and transmitted to Ahmad.',
          completeTaskIds: ['tsk-it-shift-report'],
          evidenceSummary:
            'Shift Report recorded: Delivered 15:00 summary of tickets, diagnostics, recommendations, and risks.',
          evidenceType: 'document',
          criteriaIds: ['crit-it-docs', 'crit-it-comms'],
          pointsAwarded: 20,
        },
      ],
      evidenceRequirements: ['Completed 15:00 Final Shift Report'],
      assessmentCriteria: ['crit-it-docs', 'crit-it-comms'],
      nextEventRules: [],
    },
  ],
  assessmentRubric: [
    {
      id: 'crit-it-tech',
      title: 'Technical Troubleshooting',
      competencyCode: 'Technical troubleshooting (30%)',
      maxPoints: 30,
    },
    {
      id: 'crit-it-diag',
      title: 'Problem-Solving and Diagnosis',
      competencyCode: 'Problem-solving and diagnosis (20%)',
      maxPoints: 20,
    },
    {
      id: 'crit-it-comms',
      title: 'Customer Communication',
      competencyCode: 'Customer communication (15%)',
      maxPoints: 15,
    },
    {
      id: 'crit-it-docs',
      title: 'Documentation and Procedures',
      competencyCode: 'Documentation and procedures (15%)',
      maxPoints: 15,
    },
    {
      id: 'crit-it-time',
      title: 'Time and Priority Management',
      competencyCode: 'Time and priority management (10%)',
      maxPoints: 10,
    },
    {
      id: 'crit-it-judg',
      title: 'Professional Judgment',
      competencyCode: 'Professional judgment (10%)',
      maxPoints: 10,
    },
  ],
  completionConditions: {
    requiredTaskIds: [
      'tsk-it-onboarding',
      'tsk-it-001',
      'tsk-it-002',
      'tsk-it-003',
      'tsk-it-shift-report',
    ],
    minimumEvidenceCount: 5,
  },
};
