import {
  BusinessContact,
  BusinessFileDocument,
  BusinessMailMessage,
  SpreadsheetSheet,
} from './types';

/**
 * Fictional Business contacts for Nexa Business Solutions internal/client Mail.
 */
export const NEXA_BUSINESS_CONTACTS: readonly BusinessContact[] = [
  {
    id: 'bus-sarah',
    name: 'Sarah Mitchell',
    role: 'Finance & Operations Manager',
    email: 'sarah.mitchell@nexabiz.demo',
  },
  {
    id: 'bus-daniel',
    name: 'Daniel Al-Khatib',
    role: 'Procurement Lead, Cedar Ridge Trading',
    email: 'daniel@cedarridge-client.demo',
    isExternalClient: true,
  },
  {
    id: 'bus-accounting',
    name: 'Nour Al-Hassan',
    role: 'Billing & Accounts Receivable Coordinator',
    email: 'billing@nexabiz.demo',
  },
  {
    id: 'bus-logistics',
    name: 'Kareem Zayed',
    role: 'Warehouse & Dispatch Supervisor',
    email: 'dispatch@nexabiz.demo',
  },
];

/**
 * Internally consistent financial metrics for Nexa Business Solutions (JOD).
 */
export const NEXA_FINANCIAL_METRICS = {
  currency: 'JOD',
  currentMonthLabel: 'October',
  previousMonthLabel: 'September',
  budgetCapJod: 20_000,
  currentRevenue: {
    consultingServices: 48_000,
    managedOperations: 34_000,
    advisoryRetainers: 18_000,
    total: 100_000,
  },
  currentExpenses: {
    payrollBenefits: 44_000,
    officeFacilities: 12_000,
    softwareCloud: 8_500,
    marketingOutreach: 6_500,
    unscheduledLogisticsSurcharge: 9_000,
    total: 80_000,
  },
  previousMonth: {
    totalRevenue: 95_000,
    payrollBenefits: 43_200,
    officeFacilities: 12_000,
    softwareCloud: 7_500,
    marketingOutreach: 4_500,
    baselineLogistics: 1_200,
    totalExpenses: 68_400,
    netProfit: 26_600,
    profitMarginPercent: 28.0,
  },
  cashFlow: {
    openingCashJod: 62_000,
    operatingInflowsJod: 94_000,
    operatingOutflowsJod: 78_500,
    netOperatingCashFlowJod: 15_500,
    closingCashJod: 77_500,
  },
  invoiceCase: {
    poNumber: 'PO-2026-418',
    invoiceNumber: 'INV-2026-889',
    unitPriceJod: 850,
    poUnits: 10,
    poTotalJod: 8_500,
    invoicedUnits: 12,
    invoicedTotalJod: 10_200,
    dispatchedUnits: 10,
    confidentialInternalUnitCostJod: 510,
    confidentialInternalMarginPercent: 40,
  },
  proposals: {
    A: {
      code: 'A' as const,
      name: 'Proposal A — Equipment Expansion',
      investmentJod: 20_000,
      projectedAnnualReturnJod: 2_400,
      illustrativeReturnPercent: 12,
      paybackYears: 8.33,
      riskLevel: 'Lower Risk · Predictable Operations',
      cashFlowStability: 'High — contract-backed operational efficiency savings',
      potentialDownside:
        'Longer 8.33-year capital recovery window; limited upside beyond fixed capacity savings.',
      strategicNotes:
        'Strengthens core service reliability, reduces overtime/logistics bottlenecks, and preserves liquidity.',
    },
    B: {
      code: 'B' as const,
      name: 'Proposal B — New Product Launch',
      investmentJod: 20_000,
      projectedAnnualReturnJod: 4_400,
      illustrativeReturnPercent: 22,
      paybackYears: 4.55,
      riskLevel: 'Higher Uncertainty · Market Exposure',
      cashFlowStability:
        'Moderate-to-Low — dependent on new customer acquisition and competitive pricing',
      potentialDownside:
        'If adoption lags by 40%, annual return drops sharply and marketing burn could delay payback past 7+ years.',
      strategicNotes:
        'Opens a new revenue line and captures faster illustrative growth if launch execution stays on budget.',
    },
    disclosure:
      'Simplified illustrative figures assume constant annual cash flows and exclude taxes and time value of money.',
  },
} as const;

/**
 * All 9 fictional business documents accessible in the Business Files app.
 */
export const INITIAL_BUSINESS_FILES: readonly BusinessFileDocument[] = [
  {
    id: 'file-monthly-revenue',
    title: 'Monthly Revenue Report',
    category: 'Financial Reports',
    periodOrRef: 'October 2026 · REF-REV-10',
    confidential: false,
    summary:
      'Itemized October revenue streams totaling JOD 100,000 across three core business lines.',
    lineItems: [
      { label: 'Consulting Services', value: 'JOD 48,000' },
      { label: 'Managed Operations', value: 'JOD 34,000' },
      { label: 'Advisory Retainers', value: 'JOD 18,000' },
      { label: 'Reported Total Revenue', value: 'JOD 100,000', note: 'Verify via Spreadsheet =SUM(...)' },
    ],
  },
  {
    id: 'file-operating-expenses',
    title: 'Operating Expenses',
    category: 'Financial Reports',
    periodOrRef: 'October 2026 · REF-EXP-10',
    confidential: false,
    summary:
      'October operating expenses showing an unusual jump in external logistics surcharges compared to historical run-rate.',
    lineItems: [
      { label: 'Payroll & Benefits', value: 'JOD 44,000' },
      { label: 'Office & Facilities', value: 'JOD 12,000' },
      { label: 'Software & Cloud', value: 'JOD 8,500' },
      { label: 'Marketing & Outreach', value: 'JOD 6,500' },
      {
        label: 'External Logistics Surcharge (Flagged)',
        value: 'JOD 9,000',
        note: 'Unusual +650% spike vs JOD 1,200 September baseline — requires investigation',
      },
      { label: 'Reported Total Expenses', value: 'JOD 80,000' },
    ],
    footnotes:
      'Dispatch note: Emergency third-party freight subcontracts were billed twice in batch EXP-44 pending operations audit.',
  },
  {
    id: 'file-previous-month',
    title: 'Previous Month Report',
    category: 'Financial Reports',
    periodOrRef: 'September 2026 · REF-FIN-09',
    confidential: false,
    summary:
      'Baseline September financial summary for month-over-month variance comparison.',
    lineItems: [
      { label: 'September Total Revenue', value: 'JOD 95,000' },
      { label: 'Payroll & Benefits', value: 'JOD 43,200' },
      { label: 'Office & Facilities', value: 'JOD 12,000' },
      { label: 'Software & Cloud', value: 'JOD 7,500' },
      { label: 'Marketing & Outreach', value: 'JOD 4,500' },
      { label: 'Baseline Logistics', value: 'JOD 1,200' },
      { label: 'September Total Expenses', value: 'JOD 68,400' },
      { label: 'September Net Profit', value: 'JOD 26,600' },
      { label: 'September Profit Margin', value: '28.0%' },
    ],
  },
  {
    id: 'file-analysis-template',
    title: 'Financial Analysis Template',
    category: 'Financial Reports',
    periodOrRef: 'Standard Ops Template v2',
    confidential: false,
    summary:
      'Standard Nexa reporting checklist for monthly profitability and variance commentary.',
    lineItems: [
      { label: 'Step 1: Total Revenue', value: '=SUM(Consulting:Retainers)' },
      { label: 'Step 2: Total Expenses', value: '=SUM(Payroll:Logistics)' },
      { label: 'Step 3: Net Profit', value: '=Total_Revenue - Total_Expenses' },
      { label: 'Step 4: Profit Margin %', value: '=Net_Profit / Total_Revenue' },
      { label: 'Step 5: Month-over-Month & Anomaly', value: 'Compare Oct vs Sep + explain abnormal expense variance' },
    ],
  },
  {
    id: 'file-purchase-order',
    title: 'Purchase Order',
    category: 'Billing & Procurement',
    periodOrRef: 'PO-2026-418 · Cedar Ridge Trading',
    confidential: false,
    summary:
      'Signed client purchase order from Daniel Al-Khatib (Cedar Ridge Trading).',
    lineItems: [
      { label: 'Client Contact', value: 'Daniel Al-Khatib (Cedar Ridge Trading)' },
      { label: 'Ordered Item', value: 'Nexa Operations Integration Kit' },
      { label: 'Authorized Quantity', value: '10 units' },
      { label: 'Agreed Unit Price', value: 'JOD 850.00' },
      { label: 'Purchase Order Total', value: 'JOD 8,500.00' },
    ],
  },
  {
    id: 'file-invoice',
    title: 'Invoice',
    category: 'Billing & Procurement',
    periodOrRef: 'INV-2026-889 · Cedar Ridge Trading',
    confidential: false,
    summary:
      'Issued client invoice currently disputed by Daniel Al-Khatib.',
    lineItems: [
      { label: 'Referenced PO', value: 'PO-2026-418' },
      { label: 'Billed Quantity', value: '12 units', note: 'Discrepancy: +2 units above PO' },
      { label: 'Billed Unit Price', value: 'JOD 850.00' },
      { label: 'Invoice Total Billed', value: 'JOD 10,200.00', note: 'JOD 1,700 higher than PO-2026-418' },
    ],
  },
  {
    id: 'file-internal-record',
    title: 'Internal Financial Record',
    category: 'Billing & Procurement',
    periodOrRef: 'IFR-2026-418 · CONFIDENTIAL INTERNAL ONLY',
    confidential: true,
    summary:
      'Internal warehouse & cost accounting reconciliation record. NEVER share unit cost, internal margin, or internal batch errors verbatim with external clients.',
    lineItems: [
      { label: 'Warehouse Dispatch Log', value: '10 units physically shipped' },
      {
        label: 'Billing Audit Root Cause',
        value: 'Billing import accidentally duplicated a 2-unit adjustment line (overbilled JOD 1,700)',
      },
      {
        label: 'CONFIDENTIAL Internal Unit Cost',
        value: 'JOD 510.00 / unit',
        note: 'Strictly internal — do not disclose externally',
      },
      {
        label: 'CONFIDENTIAL Internal Gross Margin',
        value: '40.0% (JOD 3,400 on 10 units)',
        note: 'Strictly internal — do not disclose externally',
      },
    ],
  },
  {
    id: 'file-proposal-a',
    title: 'Investment Proposal A',
    category: 'Investment Proposals',
    periodOrRef: 'Equipment Expansion · CapEx JOD 20,000',
    confidential: false,
    summary:
      'Proposal A upgrades internal workflow equipment to lower unit fulfillment friction and improve reliability.',
    lineItems: [
      { label: 'Required Capital Budget', value: 'JOD 20,000' },
      { label: 'Projected Annual Return', value: 'JOD 2,400 / year' },
      { label: 'Illustrative Annual Return', value: '12.0%' },
      { label: 'Simple Payback Period', value: '8.33 years' },
      { label: 'Risk Profile', value: 'Relatively lower risk and predictable operations' },
    ],
    footnotes:
      'Disclosure: Simplified illustrative figures assume constant annual cash flows and exclude taxes and time value of money.',
  },
  {
    id: 'file-proposal-b',
    title: 'Investment Proposal B',
    category: 'Investment Proposals',
    periodOrRef: 'New Product Launch · CapEx JOD 20,000',
    confidential: false,
    summary:
      'Proposal B funds development and rollout of a new B2B analytics add-on product line.',
    lineItems: [
      { label: 'Required Capital Budget', value: 'JOD 20,000' },
      { label: 'Projected Annual Return', value: 'JOD 4,400 / year' },
      { label: 'Illustrative Annual Return', value: '22.0%' },
      { label: 'Simple Payback Period', value: '4.55 years' },
      { label: 'Risk Profile', value: 'Higher uncertainty, customer adoption risk, and market exposure' },
    ],
    footnotes:
      'Disclosure: Simplified illustrative figures assume constant annual cash flows and exclude taxes and time value of money.',
  },
];

/**
 * Multi-sheet Spreadsheet workbook pre-loaded for Business WORKSIM.
 * Includes active formulas plus editable cells for the student to calculate and verify.
 */
export const INITIAL_BUSINESS_SHEETS: readonly SpreadsheetSheet[] = [
  {
    id: 'sheet-financials',
    name: 'Monthly Financials',
    rows: 18,
    cols: 5,
    cells: {
      A1: { raw: 'Nexa Business Solutions — Monthly Performance Model' },
      A2: { raw: 'Line Item' },
      B2: { raw: 'October (JOD)' },
      C2: { raw: 'September (JOD)' },
      D2: { raw: 'Variance (JOD)' },
      A3: { raw: 'Consulting Services' },
      B3: { raw: '48000', format: 'currency' },
      C3: { raw: '46000', format: 'currency' },
      D3: { raw: '=B3-C3', format: 'currency' },
      A4: { raw: 'Managed Operations' },
      B4: { raw: '34000', format: 'currency' },
      C4: { raw: '32000', format: 'currency' },
      D4: { raw: '=B4-C4', format: 'currency' },
      A5: { raw: 'Advisory Retainers' },
      B5: { raw: '18000', format: 'currency' },
      C5: { raw: '17000', format: 'currency' },
      D5: { raw: '=B5-C5', format: 'currency' },
      A6: { raw: 'Total Revenue' },
      B6: { raw: '=SUM(B3:B5)', format: 'currency' },
      C6: { raw: '=SUM(C3:C5)', format: 'currency' },
      D6: { raw: '=B6-C6', format: 'currency' },
      A8: { raw: 'Payroll & Benefits' },
      B8: { raw: '44000', format: 'currency' },
      C8: { raw: '43200', format: 'currency' },
      D8: { raw: '=B8-C8', format: 'currency' },
      A9: { raw: 'Office & Facilities' },
      B9: { raw: '12000', format: 'currency' },
      C9: { raw: '12000', format: 'currency' },
      D9: { raw: '=B9-C9', format: 'currency' },
      A10: { raw: 'Software & Cloud' },
      B10: { raw: '8500', format: 'currency' },
      C10: { raw: '7500', format: 'currency' },
      D10: { raw: '=B10-C10', format: 'currency' },
      A11: { raw: 'Marketing & Outreach' },
      B11: { raw: '6500', format: 'currency' },
      C11: { raw: '4500', format: 'currency' },
      D11: { raw: '=B11-C11', format: 'currency' },
      A12: { raw: 'External Logistics Surcharge' },
      B12: { raw: '9000', format: 'currency' },
      C12: { raw: '1200', format: 'currency' },
      D12: { raw: '=B12-C12', format: 'currency' },
      A13: { raw: 'Total Expenses' },
      B13: { raw: '=SUM(B8:B12)', format: 'currency' },
      C13: { raw: '=SUM(C8:C12)', format: 'currency' },
      D13: { raw: '=B13-C13', format: 'currency' },
      A15: { raw: 'Net Profit' },
      B15: { raw: '=B6-B13', format: 'currency' },
      C15: { raw: '=C6-C13', format: 'currency' },
      D15: { raw: '=B15-C15', format: 'currency' },
      A16: { raw: 'Profit Margin' },
      B16: { raw: '=B15/B6', format: 'percent' },
      C16: { raw: '=C15/C6', format: 'percent' },
      D16: { raw: '=B16-C16', format: 'percent' },
      A17: { raw: 'Avg Expense Category' },
      B17: { raw: '=AVERAGE(B8:B12)', format: 'currency' },
      C17: { raw: '=AVERAGE(C8:C12)', format: 'currency' },
      A18: { raw: 'Max Expense Line' },
      B18: { raw: '=MAX(B8:B12)', format: 'currency' },
      C18: { raw: '=MIN(B8:B12)', format: 'currency' },
    },
  },
  {
    id: 'sheet-investments',
    name: 'Investment Comparison',
    rows: 10,
    cols: 4,
    cells: {
      A1: { raw: 'Investment Comparison (Budget: JOD 20,000)' },
      A2: { raw: 'Metric' },
      B2: { raw: 'Proposal A (Equipment)' },
      C2: { raw: 'Proposal B (New Product)' },
      A3: { raw: 'Initial Investment (JOD)' },
      B3: { raw: '20000', format: 'currency' },
      C3: { raw: '20000', format: 'currency' },
      A4: { raw: 'Projected Annual Return (JOD)' },
      B4: { raw: '2400', format: 'currency' },
      C4: { raw: '4400', format: 'currency' },
      A5: { raw: 'Illustrative Annual Return %' },
      B5: { raw: '=B4/B3', format: 'percent' },
      C5: { raw: '=C4/C3', format: 'percent' },
      A6: { raw: 'Simple Payback (Years)' },
      B6: { raw: '=B3/B4', format: 'number' },
      C6: { raw: '=C3/C4', format: 'number' },
      A7: { raw: 'Average Annual Return (A & B)' },
      B7: { raw: '=AVERAGE(B4,C4)', format: 'currency' },
      A8: { raw: 'Disclosure' },
      B8: { raw: 'Assumes constant cash flows; excludes tax & TVM' },
    },
  },
  {
    id: 'sheet-invoice',
    name: 'Invoice Check',
    rows: 8,
    cols: 4,
    cells: {
      A1: { raw: 'Cedar Ridge Trading — PO vs Invoice Check' },
      A2: { raw: 'Document' },
      B2: { raw: 'Units' },
      C2: { raw: 'Unit Price (JOD)' },
      D2: { raw: 'Line Total (JOD)' },
      A3: { raw: 'Purchase Order PO-2026-418' },
      B3: { raw: '10', format: 'number' },
      C3: { raw: '850', format: 'currency' },
      D3: { raw: '=B3*C3', format: 'currency' },
      A4: { raw: 'Issued Invoice INV-2026-889' },
      B4: { raw: '12', format: 'number' },
      C4: { raw: '850', format: 'currency' },
      D4: { raw: '=B4*C4', format: 'currency' },
      A5: { raw: 'Discrepancy (Invoice - PO)' },
      B5: { raw: '=B4-B3', format: 'number' },
      C5: { raw: '850', format: 'currency' },
      D5: { raw: '=D4-D3', format: 'currency' },
    },
  },
];

/**
 * Timed Business Mail inbox threads unlocked over the 09:00–17:00 shift.
 */
export const INITIAL_BUSINESS_MAIL_MESSAGES: readonly BusinessMailMessage[] = [
  {
    id: 'mail-bus-0900',
    folder: 'inbox',
    senderName: 'Sarah Mitchell',
    senderEmail: 'sarah.mitchell@nexabiz.demo',
    recipientName: 'Junior Business Operations Associate',
    recipientEmail: 'ops.associate@nexabiz.demo',
    subject: 'Welcome to Nexa Business Solutions — Initial Financial Review',
    body:
      'Good morning and welcome to the Finance & Operations team at Nexa Business Solutions.\n\nTo start your 09:00–17:00 shift, please conduct an initial review of our monthly revenue, operating expenses, and profitability. Our October files will arrive in Files shortly.\n\nReply once you are ready to begin your analysis.',
    simulatedTimestamp: '09:00',
    unlockAtMinutes: 0,
    read: false,
  },
  {
    id: 'mail-bus-0915',
    folder: 'inbox',
    senderName: 'Sarah Mitchell',
    senderEmail: 'sarah.mitchell@nexabiz.demo',
    recipientName: 'Junior Business Operations Associate',
    recipientEmail: 'ops.associate@nexabiz.demo',
    subject: 'BUS-001: October Financial Package & Variance Check',
    body:
      'Hi,\n\nI have shared four files in your Files workspace: Monthly Revenue Report, Operating Expenses, Previous Month Report, and the Financial Analysis Template.\n\nPlease verify Total Revenue, Total Expenses, Net Profit, and Profit Margin in Spreadsheet, compare performance against September, investigate any unusual expense lines rather than assuming they are normal, and send me your preliminary analysis.\n\n— Sarah Mitchell',
    simulatedTimestamp: '09:15',
    unlockAtMinutes: 15,
    attachments: [
      { fileId: 'file-monthly-revenue', fileName: 'Monthly Revenue Report' },
      { fileId: 'file-operating-expenses', fileName: 'Operating Expenses' },
      { fileId: 'file-previous-month', fileName: 'Previous Month Report' },
      { fileId: 'file-analysis-template', fileName: 'Financial Analysis Template' },
    ],
    read: false,
  },
  {
    id: 'mail-bus-1040',
    folder: 'inbox',
    senderName: 'Daniel Al-Khatib',
    senderEmail: 'daniel@cedarridge-client.demo',
    recipientName: 'Junior Business Operations Associate',
    recipientEmail: 'ops.associate@nexabiz.demo',
    subject: 'Question on Invoice INV-2026-889 vs Purchase Order PO-2026-418 (BUS-002)',
    body:
      'Hello Nexa Operations Team,\n\nWe just received Invoice INV-2026-889 for JOD 10,200, which is significantly higher than our approved Purchase Order PO-2026-418 (JOD 8,500).\n\nCould you review this discrepancy and let me know what your records show before we process payment?\n\nBest regards,\nDaniel Al-Khatib\nCedar Ridge Trading',
    simulatedTimestamp: '10:40',
    unlockAtMinutes: 100,
    attachments: [
      { fileId: 'file-purchase-order', fileName: 'Purchase Order (PO-2026-418)' },
      { fileId: 'file-invoice', fileName: 'Invoice (INV-2026-889)' },
    ],
    read: false,
  },
  {
    id: 'mail-bus-1230',
    folder: 'inbox',
    senderName: 'Sarah Mitchell',
    senderEmail: 'sarah.mitchell@nexabiz.demo',
    recipientName: 'Junior Business Operations Associate',
    recipientEmail: 'ops.associate@nexabiz.demo',
    subject: 'BUS-003: JOD 20,000 Capital Allocation — Proposal A vs Proposal B',
    body:
      'Hi,\n\nExecutive leadership is allocating a JOD 20,000 budget and asked us to compare Proposal A (Equipment Expansion) and Proposal B (New Product Launch).\n\nKeep in mind that management cares deeply about risk and cash-flow resilience—not only the highest projected return. Please compare expected return, payback period, risk, cash-flow stability, downside, and strategic fit, then submit a reasoned recommendation in Finance (either A or B is welcome if your analysis is sound).\n\n— Sarah Mitchell',
    simulatedTimestamp: '12:30',
    unlockAtMinutes: 210,
    attachments: [
      { fileId: 'file-proposal-a', fileName: 'Investment Proposal A' },
      { fileId: 'file-proposal-b', fileName: 'Investment Proposal B' },
    ],
    read: false,
  },
  {
    id: 'mail-bus-1430',
    folder: 'inbox',
    senderName: 'Sarah Mitchell',
    senderEmail: 'sarah.mitchell@nexabiz.demo',
    recipientName: 'Junior Business Operations Associate',
    recipientEmail: 'ops.associate@nexabiz.demo',
    subject: 'BUS-004: Combined Final Business Report Due Before Review',
    body:
      'Hi,\n\nPlease prepare and submit your combined Final Business Report summarizing:\n1. Monthly financial analysis & logistics anomaly findings\n2. Client invoice investigation\n3. Investment comparison & recommendation\n4. Key spreadsheet calculations & chart takeaways\n5. Practical business recommendations\n\n— Sarah Mitchell',
    simulatedTimestamp: '14:30',
    unlockAtMinutes: 330,
    read: false,
  },
  {
    id: 'mail-bus-1615',
    folder: 'inbox',
    senderName: 'Sarah Mitchell',
    senderEmail: 'sarah.mitchell@nexabiz.demo',
    recipientName: 'Junior Business Operations Associate',
    recipientEmail: 'ops.associate@nexabiz.demo',
    subject: '16:15 Management Review: Key Risk Question',
    body:
      'Thanks for submitting your combined report.\n\nFor our final management checkpoint: based on the analysis you already performed, what is the biggest risk associated with your chosen investment proposal, and how should leadership monitor it?\n\nPlease submit your response in Finance or Tasks and close out your shift.\n\n— Sarah Mitchell',
    simulatedTimestamp: '16:15',
    unlockAtMinutes: 435,
    read: false,
  },
];
