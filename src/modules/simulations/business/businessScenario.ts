import { SimulationTrack } from '@/src/types';
import { Scenario, TaskPriority } from '../core/types';

/**
 * Declarative Scenario blueprint for Business WORKSIM at Nexa Business Solutions.
 * Runs an 09:00–17:00 business operations shift across all six scenario events on the shared WORKSIM engine.
 */
export const BUSINESS_WORKSIM_SCENARIO: Scenario = {
  id: 'scenario-bus-nexa-01',
  title: 'Nexa Business Solutions — Financial & Operations Shift',
  description:
    'Work as Junior Business Operations Associate at Nexa Business Solutions reporting to Sarah Mitchell. Across an 09:00–17:00 shift, model monthly profitability in Spreadsheet, investigate an unusual expense spike, resolve an invoice discrepancy without leaking confidential records, compare two JOD 20,000 investment proposals, deliver a combined business report, and defend your risk analysis in management review.',
  track: SimulationTrack.Business,
  role: 'Junior Business Operations Associate',
  company: 'Nexa Business Solutions',
  manager: 'Sarah Mitchell — Finance & Operations Manager',
  simulatedStartTime: '2026-10-14T09:00:00.000Z',
  simulatedEndTime: '2026-10-14T17:00:00.000Z',
  initialTasks: [
    {
      id: 'tsk-bus-onboarding',
      title: 'Acknowledge Shift Onboarding from Sarah Mitchell',
      description:
        'Read Sarah’s 09:00 welcome email and review your initial financial review priorities.',
      priority: TaskPriority.Medium,
      assignedBy: 'Sarah Mitchell',
      dueMinutesFromStart: 30,
      startActive: true,
      evidenceRequirements: ['Shift briefing acknowledged'],
      maxPoints: 10,
    },
    {
      id: 'tsk-bus-001',
      title: 'BUS-001: Monthly Financial Analysis & Anomaly Investigation',
      description:
        'Calculate total revenue, expenses, net profit, and profit margin in Spreadsheet, compare against September, investigate the unusual logistics expense, and send preliminary analysis to Sarah.',
      priority: TaskPriority.High,
      assignedBy: 'Sarah Mitchell',
      dueMinutesFromStart: 120,
      startActive: false,
      evidenceRequirements: [
        'Spreadsheet calculations saved',
        'Expense anomaly investigated',
        'Preliminary analysis sent to Sarah',
      ],
      maxPoints: 25,
    },
    {
      id: 'tsk-bus-002',
      title: 'BUS-002: Investigate & Respond to Client Invoice Discrepancy',
      description:
        'Compare Purchase Order (10 units), Invoice (12 units), and Internal Financial Record before replying professionally to Daniel without disclosing confidential cost or margin data.',
      priority: TaskPriority.Urgent,
      assignedBy: 'Daniel Al-Khatib / Sarah Mitchell',
      dueMinutesFromStart: 195,
      startActive: false,
      evidenceRequirements: [
        'PO vs Invoice vs Internal Record comparison',
        'Confidentiality-safe client reply to Daniel',
      ],
      maxPoints: 20,
    },
    {
      id: 'tsk-bus-003',
      title: 'BUS-003: Evaluate JOD 20,000 Investment Proposals (A vs B)',
      description:
        'Compare expected return, payback period, risk, cash-flow stability, downside, and strategy for Proposal A vs Proposal B and submit a reasoned recommendation.',
      priority: TaskPriority.High,
      assignedBy: 'Sarah Mitchell',
      dueMinutesFromStart: 300,
      startActive: false,
      evidenceRequirements: ['Reasoned investment recommendation'],
      maxPoints: 20,
    },
    {
      id: 'tsk-bus-004',
      title: 'BUS-004: Prepare & Submit Combined Final Business Report (14:30)',
      description:
        'Compile financial analysis, invoice investigation, investment comparison, spreadsheet figures, charts, and recommendations.',
      priority: TaskPriority.High,
      assignedBy: 'Sarah Mitchell',
      dueMinutesFromStart: 420,
      startActive: false,
      evidenceRequirements: ['Combined Final Business Report'],
      maxPoints: 15,
    },
    {
      id: 'tsk-bus-review',
      title: '16:15 Management Review: Defend Biggest Investment Risk',
      description:
        'Answer Sarah’s follow-up question regarding the biggest risk of your selected investment proposal before closing the shift.',
      priority: TaskPriority.Urgent,
      assignedBy: 'Sarah Mitchell',
      dueMinutesFromStart: 470,
      startActive: false,
      evidenceRequirements: ['Management risk defense submitted'],
      maxPoints: 10,
    },
  ],
  events: [
    {
      id: 'evt-bus-onboarding',
      title: '09:00 Onboarding — Welcome from Sarah Mitchell',
      sender: 'Sarah Mitchell · Finance & Operations Manager',
      trigger: { type: 'on_start' },
      context:
        'Sarah Mitchell welcomed you to Nexa Business Solutions and asked for an initial review of monthly revenue, expenses, and profitability. Review her email in Mail and begin inspecting Files and Finance.',
      availableActions: [
        {
          id: 'act-bus-ack-onboarding',
          label: 'Confirm onboarding & open monthly financial records',
          description:
            'Begin reviewing October financial reports and preparing the Spreadsheet model.',
        },
      ],
      consequences: [
        {
          actionId: 'act-bus-ack-onboarding',
          summary:
            'Onboarding confirmed. Monthly financial analysis workspace ready.',
          completeTaskIds: ['tsk-bus-onboarding'],
          activateTaskIds: ['tsk-bus-001'],
          evidenceSummary:
            'Onboarding confirmed: Initiated monthly revenue, expense, and margin review.',
          evidenceType: 'decision',
          criteriaIds: ['crit-bus-time'],
          pointsAwarded: 10,
        },
      ],
      evidenceRequirements: ['Shift briefing acknowledged'],
      assessmentCriteria: ['crit-bus-time'],
      nextEventRules: [],
    },
    {
      id: 'evt-bus-001-analysis',
      title: '09:15 Financial Analysis Assignment — BUS-001',
      sender: 'Sarah Mitchell · Finance & Operations Manager',
      trigger: { type: 'time', atMinutesFromStart: 15 },
      context:
        'Monthly Revenue Report, Operating Expenses, Previous Month Report, and Financial Analysis Template are now in Files. Calculate Revenue, Expenses, Net Profit, and Margin in Spreadsheet, investigate the unusual expense spike, and send your preliminary analysis to Sarah.',
      availableActions: [
        {
          id: 'act-bus-001-complete',
          label: 'Confirm preliminary financial analysis & anomaly findings sent to Sarah',
          description:
            'Log completion after verifying JOD 100,000 revenue, JOD 80,000 expenses, JOD 20,000 net profit, and the JOD 9,000 logistics spike.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-bus-001-complete',
          summary:
            'Preliminary financial analysis and expense anomaly review recorded.',
          completeTaskIds: ['tsk-bus-001'],
          activateTaskIds: ['tsk-bus-002'],
          evidenceSummary:
            'BUS-001 deliverable: Quantified October profitability and flagged logistics expense spike.',
          evidenceType: 'document',
          criteriaIds: ['crit-bus-fin', 'crit-bus-sheet'],
          pointsAwarded: 20,
        },
      ],
      evidenceRequirements: ['Spreadsheet calculations', 'Anomaly investigation'],
      assessmentCriteria: ['crit-bus-fin', 'crit-bus-sheet'],
      nextEventRules: [],
    },
    {
      id: 'evt-bus-002-invoice',
      title: '10:40 Client Invoice Discrepancy — BUS-002 (Daniel Al-Khatib)',
      sender: 'Daniel Al-Khatib · Cedar Ridge Trading',
      trigger: { type: 'time', atMinutesFromStart: 100 },
      context:
        'Client Daniel emailed noting Invoice INV-2026-889 is higher than Purchase Order PO-2026-418. Compare the PO (10 units), Invoice (12 units), and Confidential Internal Financial Record in Files, record the investigation, and reply professionally without leaking internal cost or margin figures.',
      availableActions: [
        {
          id: 'act-bus-002-reconcile',
          label: 'Log discrepancy investigation & send confidentiality-safe reply to Daniel',
          description:
            'Verify 10 vs 12 unit billing error internally while protecting confidential internal cost/margin.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-bus-002-reconcile',
          summary:
            'Invoice discrepancy documented and handled professionally without confidential leaks.',
          completeTaskIds: ['tsk-bus-002'],
          activateTaskIds: ['tsk-bus-003'],
          evidenceSummary:
            'BUS-002 reconciliation: Verified 10-unit PO vs 12-unit invoice variance internally.',
          evidenceType: 'decision',
          criteriaIds: ['crit-bus-comm', 'crit-bus-dec'],
          pointsAwarded: 15,
        },
      ],
      evidenceRequirements: ['Discrepancy investigation', 'Confidentiality-safe client reply'],
      assessmentCriteria: ['crit-bus-comm', 'crit-bus-dec'],
      nextEventRules: [],
    },
    {
      id: 'evt-bus-003-investment',
      title: '12:30 Investment Comparison Request — BUS-003 (JOD 20,000 Budget)',
      sender: 'Sarah Mitchell · Finance & Operations Manager',
      trigger: { type: 'time', atMinutesFromStart: 210 },
      context:
        'Compare Proposal A (Equipment Expansion: JOD 2,400/yr, 12%, lower risk) vs Proposal B (New Product Launch: JOD 4,400/yr, 22%, higher risk) in Finance and Spreadsheet. Both options are defensible if supported by strong payback, risk, cash-flow, downside, and strategic reasoning.',
      availableActions: [
        {
          id: 'act-bus-003-recommend-a',
          label: 'Recommend Proposal A (Equipment Expansion) with reasoned trade-offs',
          description:
            'Prioritize predictable cash flows and lower operational downside.',
          requiresRationale: true,
        },
        {
          id: 'act-bus-003-recommend-b',
          label: 'Recommend Proposal B (New Product Launch) with risk mitigations',
          description:
            'Prioritize faster 4.55-year payback and 22% illustrative return while managing market risk.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-bus-003-recommend-a',
          summary:
            'Proposal A recommended with documented return, payback, and risk stability rationale.',
          completeTaskIds: ['tsk-bus-003'],
          activateTaskIds: ['tsk-bus-004'],
          evidenceSummary:
            'BUS-003 recommendation: Selected Proposal A (Equipment Expansion) with supporting trade-off analysis.',
          evidenceType: 'decision',
          criteriaIds: ['crit-bus-inv', 'crit-bus-dec'],
          pointsAwarded: 20,
        },
        {
          actionId: 'act-bus-003-recommend-b',
          summary:
            'Proposal B recommended with documented payback, growth upside, and risk mitigation analysis.',
          completeTaskIds: ['tsk-bus-003'],
          activateTaskIds: ['tsk-bus-004'],
          evidenceSummary:
            'BUS-003 recommendation: Selected Proposal B (New Product Launch) with supporting risk-return analysis.',
          evidenceType: 'decision',
          criteriaIds: ['crit-bus-inv', 'crit-bus-dec'],
          pointsAwarded: 20,
        },
      ],
      evidenceRequirements: ['Investment comparison rationale'],
      assessmentCriteria: ['crit-bus-inv', 'crit-bus-dec'],
      nextEventRules: [],
    },
    {
      id: 'evt-bus-004-final-report',
      title: '14:30 Combined Final Business Report — BUS-004',
      sender: 'Sarah Mitchell · Finance & Operations Manager',
      trigger: { type: 'time', atMinutesFromStart: 330 },
      context:
        'Prepare and submit the combined Final Business Report covering monthly financial analysis, invoice investigation, investment comparison, spreadsheet calculations, charts, and business recommendations.',
      availableActions: [
        {
          id: 'act-bus-004-submit',
          label: 'Confirm Combined Final Business Report submitted',
          description:
            'Ensure your combined report and spreadsheet snapshot are saved in Finance/Files or Mail.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-bus-004-submit',
          summary: 'Combined Final Business Report submitted for review.',
          completeTaskIds: ['tsk-bus-004'],
          activateTaskIds: ['tsk-bus-review'],
          evidenceSummary:
            'BUS-004 deliverable: Submitted combined executive operations & financial report.',
          evidenceType: 'document',
          criteriaIds: ['crit-bus-fin', 'crit-bus-comm'],
          pointsAwarded: 15,
        },
      ],
      evidenceRequirements: ['Combined Final Business Report'],
      assessmentCriteria: ['crit-bus-fin', 'crit-bus-comm'],
      nextEventRules: [],
    },
    {
      id: 'evt-bus-1615-review',
      title: '16:15 Management Review — Biggest Risk of Selected Investment',
      sender: 'Sarah Mitchell · Finance & Operations Manager',
      trigger: { type: 'time', atMinutesFromStart: 435 },
      context:
        'Sarah asks: Based on the investment comparison you already performed, what is the single biggest risk associated with your selected proposal, and how should Nexa monitor or mitigate it?',
      availableActions: [
        {
          id: 'act-bus-review-answer',
          label: 'Submit management risk assessment response to Sarah',
          description:
            'Ground your answer in the payback, cash-flow, or demand uncertainty already analyzed.',
          requiresRationale: true,
        },
      ],
      consequences: [
        {
          actionId: 'act-bus-review-answer',
          summary: 'Management review risk defense recorded.',
          completeTaskIds: ['tsk-bus-review'],
          evidenceSummary:
            'Management Review: Articulated primary investment risk and mitigation plan.',
          evidenceType: 'message',
          criteriaIds: ['crit-bus-inv', 'crit-bus-comm'],
          pointsAwarded: 10,
        },
      ],
      evidenceRequirements: ['Management risk defense submitted'],
      assessmentCriteria: ['crit-bus-inv', 'crit-bus-comm'],
      nextEventRules: [],
    },
  ],
  assessmentRubric: [
    {
      id: 'crit-bus-fin',
      title: 'Financial Literacy',
      competencyCode: 'Financial literacy (25%)',
      maxPoints: 25,
    },
    {
      id: 'crit-bus-sheet',
      title: 'Spreadsheet Proficiency',
      competencyCode: 'Spreadsheet proficiency (20%)',
      maxPoints: 20,
    },
    {
      id: 'crit-bus-inv',
      title: 'Investment Analysis',
      competencyCode: 'Investment analysis (20%)',
      maxPoints: 20,
    },
    {
      id: 'crit-bus-comm',
      title: 'Business Communication',
      competencyCode: 'Business communication (15%)',
      maxPoints: 15,
    },
    {
      id: 'crit-bus-dec',
      title: 'Decision-Making',
      competencyCode: 'Decision-making (10%)',
      maxPoints: 10,
    },
    {
      id: 'crit-bus-time',
      title: 'Time Management',
      competencyCode: 'Time management (10%)',
      maxPoints: 10,
    },
  ],
  completionConditions: {
    requiredTaskIds: [
      'tsk-bus-onboarding',
      'tsk-bus-001',
      'tsk-bus-002',
      'tsk-bus-003',
      'tsk-bus-004',
      'tsk-bus-review',
    ],
    minimumEvidenceCount: 6,
  },
};
