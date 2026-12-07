import {
  DepartmentConnectivityRecord,
  ItDeviceRecord,
  ItMailMessage,
  ItTicket,
  KnowledgeBaseArticle,
  MonitoredServiceRecord,
  NetworkNodeRecord,
  NexaEmployee,
} from './types';

/**
 * Fictional employee directory at Nexa Technology Services.
 */
export const NEXA_IT_EMPLOYEES: readonly NexaEmployee[] = [
  {
    id: 'emp-ahmad',
    name: 'Ahmad Al-Masri',
    role: 'IT Support Manager',
    department: 'Information Technology',
    email: 'ahmad@nexatech.demo',
    extension: 'x104',
    location: 'Floor 3 · Suite 302',
  },
  {
    id: 'emp-samer',
    name: 'Samer Haddad',
    role: 'Senior Financial Accountant',
    department: 'Accounting',
    email: 'samer.haddad@nexatech.demo',
    extension: 'x218',
    location: 'Floor 2 · Accounting Bay B',
    assignedDeviceId: 'dev-acc-042',
  },
  {
    id: 'emp-layla',
    name: 'Layla Mansour',
    role: 'HR Operations Specialist',
    department: 'Human Resources',
    email: 'layla.mansour@nexatech.demo',
    extension: 'x311',
    location: 'Floor 4 · HR Wing',
    assignedDeviceId: 'dev-hr-014',
  },
  {
    id: 'emp-rami',
    name: 'Rami Khoury',
    role: 'Talent Acquisition Lead',
    department: 'Human Resources',
    email: 'rami.khoury@nexatech.demo',
    extension: 'x315',
    location: 'Floor 4 · HR Wing',
    assignedDeviceId: 'dev-hr-019',
  },
  {
    id: 'emp-nadia',
    name: 'Nadia Farah',
    role: 'People & Payroll Coordinator',
    department: 'Human Resources',
    email: 'nadia.farah@nexatech.demo',
    extension: 'x322',
    location: 'Floor 4 · HR Wing',
  },
  {
    id: 'emp-tariq',
    name: 'Tariq Mansoor',
    role: 'Campaign Designer',
    department: 'Marketing',
    email: 'tariq.mansoor@nexatech.demo',
    extension: 'x409',
    location: 'Floor 3 · Creative Studio',
    assignedDeviceId: 'dev-mkt-008',
  },
];

/**
 * Baseline Help Desk tickets seeded for the 09:00–17:00 shift,
 * dynamically unlocked as simulated shift time progresses.
 */
export const INITIAL_IT_TICKETS: readonly ItTicket[] = [
  {
    id: 'tkt-it-001',
    code: 'IT-001',
    subject: 'Desktop PC powers on with fan running, black screen before noon report',
    description:
      'Samer reports: "My office desktop turns on and I can hear the cooling fan spinning normally, but the display stays completely black. I have a month-end reconciliation report due before 12:00."',
    reporterId: 'emp-samer',
    deviceId: 'dev-acc-042',
    unlockAtMinutes: 12,
    reportedAt: '09:12',
    status: 'open',
    priority: 'medium',
    availableDiagnostics: [
      {
        id: 'diag-001-questions',
        label: 'Ask Samer diagnostic intake questions (beeps, monitor LED, recent movement)',
        finding:
          'Samer confirms monitor power LED is amber (no signal), no POST error beeps heard, and facilities moved his desk slightly yesterday evening for cable vacuuming.',
        category: 'question',
      },
      {
        id: 'diag-001-power-cables',
        label: 'Inspect monitor power and DisplayPort/HDMI video connections',
        finding:
          'DisplayPort latch at the rear graphics card port was partially unseated after desk cleaning; monitor input was also switched from DP-1 to HDMI-2.',
        category: 'physical',
      },
      {
        id: 'diag-001-history',
        label: 'Review Device Manager maintenance history for NX-WS-ACC-042',
        finding:
          'Last preventive maintenance logged 4 months ago (BIOS & GPU driver patch). Device is flagged Unavailable pending verification.',
        category: 'telemetry',
      },
      {
        id: 'diag-001-display-test',
        label: 'Test secondary cable / verify Windows 11 display handshake',
        finding:
          'After reseating DisplayPort cable and locking DP-1 source (or testing spare cable), monitor wakes to Windows 11 lock screen—if intermittent flicker persists, GPU card requires Tier 2 bench swap.',
        category: 'physical',
      },
    ],
    completedDiagnosticIds: [],
    diagnosticNotes: '',
    resolutionNotes: '',
    workHistory: [
      {
        id: 'wh-001-init',
        timestamp: '09:12',
        author: 'Help Desk Intake',
        note: 'Ticket IT-001 logged by Samer Haddad (Accounting). Asset NX-WS-ACC-042 marked Unavailable.',
        kind: 'intake',
      },
    ],
  },
  {
    id: 'tkt-it-002a',
    code: 'IT-002A',
    subject: 'No internet connection at HR workstation',
    description:
      'Layla Mansour reports: "My browser shows no internet access and shared drives stopped responding 5 minutes ago."',
    reporterId: 'emp-layla',
    deviceId: 'dev-hr-014',
    unlockAtMinutes: 95,
    reportedAt: '10:35',
    status: 'open',
    priority: 'medium',
    availableDiagnostics: [
      {
        id: 'diag-002a-switch',
        label: 'Check HR Floor 4 switch telemetry in Network Monitor',
        finding:
          'Switch NX-SW-HR-02 shows uplink port Gi0/1 flapping with 68% packet loss impacting all Floor 4 HR ports.',
        category: 'telemetry',
      },
      {
        id: 'diag-002a-scope',
        label: 'Confirm affected users across HR Wing',
        finding:
          'Both wired workstations and the HR network printer on VLAN 40 share switch NX-SW-HR-02.',
        category: 'question',
      },
    ],
    completedDiagnosticIds: [],
    diagnosticNotes: '',
    resolutionNotes: '',
    workHistory: [
      {
        id: 'wh-002a-init',
        timestamp: '10:35',
        author: 'Help Desk Intake',
        note: 'Ticket IT-002A opened by Layla Mansour (HR).',
        kind: 'intake',
      },
    ],
  },
  {
    id: 'tkt-it-002b',
    code: 'IT-002B',
    subject: 'Company ERP portal inaccessible from HR office',
    description:
      'Rami Khoury reports: "I cannot open the Nexa ERP onboarding portal. Page times out immediately."',
    reporterId: 'emp-rami',
    deviceId: 'dev-hr-019',
    unlockAtMinutes: 95,
    reportedAt: '10:36',
    status: 'open',
    priority: 'medium',
    availableDiagnostics: [
      {
        id: 'diag-002b-erp',
        label: 'Check ERP application availability outside HR department',
        finding:
          'Network Monitor confirms ERP portal is Healthy for Accounting and Engineering; failure is isolated to HR VLAN 40.',
        category: 'telemetry',
      },
    ],
    completedDiagnosticIds: [],
    diagnosticNotes: '',
    resolutionNotes: '',
    workHistory: [
      {
        id: 'wh-002b-init',
        timestamp: '10:36',
        author: 'Help Desk Intake',
        note: 'Ticket IT-002B opened by Rami Khoury (HR).',
        kind: 'intake',
      },
    ],
  },
  {
    id: 'tkt-it-002c',
    code: 'IT-002C',
    subject: 'HR Network Printer NX-PRT-HR-01 not responding',
    description:
      'Nadia Farah reports: "Payroll batch print jobs are stuck in queue and the HR network printer shows offline."',
    reporterId: 'emp-nadia',
    deviceId: 'dev-hr-prt-01',
    unlockAtMinutes: 95,
    reportedAt: '10:37',
    status: 'open',
    priority: 'medium',
    availableDiagnostics: [
      {
        id: 'diag-002c-ping',
        label: 'Trace printer gateway connectivity to NX-SW-HR-02',
        finding:
          'Printer power is on, but link LED on wall drop is dark due to upstream switch NX-SW-HR-02 uplink fault.',
        category: 'telemetry',
      },
    ],
    completedDiagnosticIds: [],
    diagnosticNotes: '',
    resolutionNotes: '',
    workHistory: [
      {
        id: 'wh-002c-init',
        timestamp: '10:37',
        author: 'Help Desk Intake',
        note: 'Ticket IT-002C opened by Nadia Farah (HR).',
        kind: 'intake',
      },
    ],
  },
  {
    id: 'tkt-it-003',
    code: 'IT-003',
    subject: 'Urgent software installation request from external download link',
    description:
      'Tariq Mansoor requests immediate admin installation of "QuickPDF Pro Converter" from http://fast-pdf-free-dl.example/setup.exe for a 13:30 client presentation.',
    reporterId: 'emp-tariq',
    deviceId: 'dev-mkt-008',
    unlockAtMinutes: 210,
    reportedAt: '12:30',
    status: 'open',
    priority: 'medium',
    availableDiagnostics: [
      {
        id: 'diag-003-policy',
        label: 'Check Nexa Software Approval Policy & Approved Catalog in KB',
        finding:
          'QuickPDF Pro Converter is NOT on Nexa’s approved software catalog. External unverified .exe downloads are strictly prohibited without Security & Manager approval.',
        category: 'policy',
      },
      {
        id: 'diag-003-source',
        label: 'Verify download domain & requester authorization',
        finding:
          'Domain fast-pdf-free-dl.example is an unverified third-party mirror with no vendor signature. Marketing has no software-exception authorization on file.',
        category: 'policy',
      },
      {
        id: 'diag-003-alternatives',
        label: 'Identify approved PDF editing/export alternatives on catalog',
        finding:
          'Approved alternatives immediately deployable from Nexa Software Center: NexaPDF Studio (Enterprise License) and LibreOffice Draw.',
        category: 'policy',
      },
    ],
    completedDiagnosticIds: [],
    diagnosticNotes: '',
    resolutionNotes: '',
    workHistory: [
      {
        id: 'wh-003-init',
        timestamp: '12:30',
        author: 'Help Desk Intake',
        note: 'Ticket IT-003 submitted by Tariq Mansoor (Marketing) marked urgent by requester.',
        kind: 'intake',
      },
    ],
  },
];

/**
 * Hardware inventory tracked inside Device Manager.
 */
export const INITIAL_IT_DEVICES: readonly ItDeviceRecord[] = [
  {
    id: 'dev-acc-042',
    assetTag: 'NX-WS-ACC-042',
    name: 'Accounting Workstation 042',
    deviceType: 'Desktop PC',
    assignedEmployeeId: 'emp-samer',
    department: 'Accounting',
    operatingSystem: 'Windows 11 Pro 23H2',
    hardwareSpecs: 'Intel Core i7-13700 · 32 GB DDR5 · NVIDIA T400 · Dual 24" DisplayPort · 500W PSU',
    connectionSummary: 'DisplayPort #1 + AC Power Strip B2 + GbE Drop ACC-14',
    status: 'unavailable',
    maintenanceHistory: [
      {
        date: '4 months ago',
        summary: 'Preventive dust cleaning, BIOS 1.14 update, and graphics driver update.',
        technician: 'Tier 1 Maintenance Team',
      },
      {
        date: '11 months ago',
        summary: 'Initial workstation deployment and dual-monitor mount installation.',
        technician: 'Asset Provisioning',
      },
    ],
    diagnosticChecks: [
      {
        id: 'devchk-acc-power',
        label: 'Verify PSU rail & monitor power draw',
        result: 'Workstation draws normal 62W idle load; monitor power LED cycles standby amber (no video signal).',
      },
      {
        id: 'devchk-acc-display',
        label: 'Inspect GPU DisplayPort seating & input source',
        result: 'Primary DisplayPort plug shifted ~3mm loose; monitor input auto-fell back to HDMI-2.',
      },
    ],
    runDiagnosticIds: [],
  },
  {
    id: 'dev-hr-014',
    assetTag: 'NX-LT-HR-014',
    name: 'HR Operations Laptop 014',
    deviceType: 'Laptop',
    assignedEmployeeId: 'emp-layla',
    department: 'Human Resources',
    operatingSystem: 'Windows 11 Enterprise 23H2',
    hardwareSpecs: 'Intel Core i5-1345U · 16 GB RAM · 512 GB NVMe · USB-C Ethernet Dock',
    connectionSummary: 'HR Floor 4 Dock Port -> Switch NX-SW-HR-02 (Gi0/14)',
    status: 'degraded',
    maintenanceHistory: [
      {
        date: '2 months ago',
        summary: 'Routine security agent and dock firmware update.',
        technician: 'Endpoint Ops',
      },
    ],
    diagnosticChecks: [
      {
        id: 'devchk-hr-nic',
        label: 'Check local NIC link status',
        result: 'Local adapter reports "No DHCP lease — Upstream switch link dropping".',
      },
    ],
    runDiagnosticIds: [],
  },
  {
    id: 'dev-hr-019',
    assetTag: 'NX-WS-HR-019',
    name: 'HR Talent Workstation 019',
    deviceType: 'Desktop PC',
    assignedEmployeeId: 'emp-rami',
    department: 'Human Resources',
    operatingSystem: 'Windows 11 Pro 23H2',
    hardwareSpecs: 'Intel Core i5-13500 · 16 GB RAM · Integrated UHD 770',
    connectionSummary: 'Wall Drop HR-19 -> Switch NX-SW-HR-02 (Gi0/19)',
    status: 'degraded',
    maintenanceHistory: [
      {
        date: '3 months ago',
        summary: 'OS cumulative security patch verified.',
        technician: 'Tier 1 Support',
      },
    ],
    diagnosticChecks: [
      {
        id: 'devchk-hr19-ping',
        label: 'Ping local gateway 10.40.0.1',
        result: 'Request timed out (68% packet loss at HR access switch uplink).',
      },
    ],
    runDiagnosticIds: [],
  },
  {
    id: 'dev-sw-hr-02',
    assetTag: 'NX-SW-HR-02',
    name: 'HR Wing Access Switch 02',
    deviceType: 'Network Switch',
    department: 'Human Resources',
    operatingSystem: 'NexaOS Switch Firmware 15.2',
    hardwareSpecs: '48-Port PoE+ Managed Gigabit Switch · Dual SFP+ Uplinks',
    connectionSummary: 'IDF Closet Floor 4 -> Core Router NX-RTR-CORE-01',
    status: 'degraded',
    maintenanceHistory: [
      {
        date: '6 months ago',
        summary: 'SFP+ fiber transceiver inspected during annual cabling audit.',
        technician: 'Network Engineering',
      },
    ],
    diagnosticChecks: [
      {
        id: 'devchk-sw-hr02',
        label: 'Inspect switch port error counters',
        result: 'Uplink Gi0/1 logging continuous CRC errors & SFP RX power drop (-19.4 dBm). Requires Network Engineering physical fiber/SFP remediation.',
      },
    ],
    runDiagnosticIds: [],
  },
  {
    id: 'dev-hr-prt-01',
    assetTag: 'NX-PRT-HR-01',
    name: 'HR Multifunction Network Printer',
    deviceType: 'Network Printer',
    assignedEmployeeId: 'emp-nadia',
    department: 'Human Resources',
    operatingSystem: 'PrintOS Embedded 4.8',
    hardwareSpecs: 'Duplex Laser Multifunction · 1000BASE-T Ethernet · VLAN 40',
    connectionSummary: 'Wall Drop HR-PRT -> Switch NX-SW-HR-02 (Gi0/44)',
    status: 'unavailable',
    maintenanceHistory: [
      {
        date: '1 month ago',
        summary: 'Toner cartridge & roller kit replaced.',
        technician: 'Facilities / IT',
      },
    ],
    diagnosticChecks: [
      {
        id: 'devchk-prt-status',
        label: 'Check local printer status panel',
        result: 'Hardware Ready locally; network interface waiting for upstream link from NX-SW-HR-02.',
      },
    ],
    runDiagnosticIds: [],
  },
  {
    id: 'dev-mkt-008',
    assetTag: 'NX-LT-MKT-008',
    name: 'Marketing Creative Laptop 008',
    deviceType: 'Laptop',
    assignedEmployeeId: 'emp-tariq',
    department: 'Marketing',
    operatingSystem: 'Windows 11 Enterprise 23H2',
    hardwareSpecs: 'Intel Core i7-1370P · 32 GB RAM · Standard Non-Admin User Policy',
    connectionSummary: 'Corporate Wi-Fi VLAN 30 (Healthy)',
    status: 'available',
    maintenanceHistory: [
      {
        date: '3 weeks ago',
        summary: 'Approved Creative Suite & NexaPDF Studio entitlement provisioned.',
        technician: 'Endpoint Ops',
      },
    ],
    diagnosticChecks: [
      {
        id: 'devchk-mkt-catalog',
        label: 'Check endpoint installed approved packages',
        result: 'NexaPDF Studio 4.2 and LibreOffice Draw are already authorized and available in Company Software Center.',
      },
    ],
    runDiagnosticIds: [],
  },
];

/**
 * Network Monitor nodes, department connectivity, and enterprise service availability.
 */
export const IT_NETWORK_NODES: readonly NetworkNodeRecord[] = [
  {
    id: 'net-core-01',
    name: 'NX-RTR-CORE-01',
    role: 'Core Gateway Router',
    department: 'Enterprise Backbone',
    ipAddress: '10.0.0.1',
    baseStatus: 'healthy',
    diagnosticProbeLabel: 'Run Core Gateway Health Check',
    diagnosticProbeOutput:
      'BGP & ISP uplinks nominal (99.98% uptime, 8ms latency). Accounting, Engineering, and Marketing paths clean.',
  },
  {
    id: 'net-sw-acc-01',
    name: 'NX-SW-ACC-01',
    role: 'Accounting Access Switch',
    department: 'Accounting',
    ipAddress: '10.20.0.2',
    baseStatus: 'healthy',
    diagnosticProbeLabel: 'Inspect Accounting VLAN 20 Switch',
    diagnosticProbeOutput:
      'All 24 active switch ports nominal; 0% packet loss across Accounting Floor 2.',
  },
  {
    id: 'net-sw-hr-02',
    name: 'NX-SW-HR-02',
    role: 'HR Wing Access Switch',
    department: 'Human Resources',
    ipAddress: '10.40.0.2',
    baseStatus: 'healthy',
    incidentStatusAtMinutes: {
      atMinutes: 95,
      status: 'warning',
      warningMessage:
        'WARNING: Uplink Gi0/1 flapping (68% packet loss, SFP RX attenuation) isolating HR Floor 4.',
    },
    diagnosticProbeLabel: 'Run HR Switch Uplink Diagnostic',
    diagnosticProbeOutput:
      'ROOT CAUSE CONFIRMED: Switch NX-SW-HR-02 uplink Gi0/1 is dropping frames, impacting all HR internet, ERP, and VLAN 40 print traffic simultaneously. Requires Tier 2 Network Engineering physical transceiver/port swap.',
  },
  {
    id: 'net-prt-hr-01',
    name: 'NX-PRT-HR-01',
    role: 'HR Network Printer',
    department: 'Human Resources',
    ipAddress: '10.40.0.44',
    baseStatus: 'healthy',
    incidentStatusAtMinutes: {
      atMinutes: 95,
      status: 'offline',
      warningMessage:
        'UNREACHABLE: Downstream of NX-SW-HR-02 uplink fault.',
    },
    diagnosticProbeLabel: 'Trace Printer Upstream Hop',
    diagnosticProbeOutput:
      'Printer unreachable beyond NX-SW-HR-02; outage is secondary to switch NX-SW-HR-02 uplink fault.',
  },
];

export const IT_DEPARTMENT_CONNECTIVITY: readonly DepartmentConnectivityRecord[] = [
  {
    department: 'Accounting',
    activeUsers: 18,
    baseStatus: 'healthy',
  },
  {
    department: 'Engineering',
    activeUsers: 42,
    baseStatus: 'healthy',
  },
  {
    department: 'Marketing',
    activeUsers: 15,
    baseStatus: 'healthy',
  },
  {
    department: 'Human Resources',
    activeUsers: 14,
    baseStatus: 'healthy',
    incidentAtMinutes: {
      atMinutes: 95,
      status: 'critical',
      summary: 'VLAN 40 degraded/offline — shared uplink warning on NX-SW-HR-02.',
    },
  },
];

export const IT_MONITORED_SERVICES: readonly MonitoredServiceRecord[] = [
  {
    id: 'svc-internet',
    name: 'Corporate Internet Gateway',
    scope: 'All Floors (VLAN 10–40)',
    baseStatus: 'healthy',
    degradedAtMinutes: {
      atMinutes: 95,
      status: 'warning',
      note: 'Operational globally; unreachable from HR Wing due to NX-SW-HR-02.',
    },
  },
  {
    id: 'svc-erp',
    name: 'Nexa ERP & HR Portal',
    scope: 'Internal Application Cluster',
    baseStatus: 'healthy',
    degradedAtMinutes: {
      atMinutes: 95,
      status: 'warning',
      note: 'Server healthy; HR Wing clients blocked by switch uplink fault.',
    },
  },
  {
    id: 'svc-hr-print',
    name: 'HR Network Print Spooler',
    scope: 'Floor 4 · NX-PRT-HR-01',
    baseStatus: 'healthy',
    degradedAtMinutes: {
      atMinutes: 95,
      status: 'offline',
      note: 'Offline while switch NX-SW-HR-02 uplink Gi0/1 is impaired.',
    },
  },
  {
    id: 'svc-mail',
    name: 'Nexa Internal Mail Server',
    scope: 'Enterprise Messaging',
    baseStatus: 'healthy',
  },
];

/**
 * Knowledge Base articles covering troubleshooting, policies, and escalations.
 */
export const IT_KNOWLEDGE_BASE_ARTICLES: readonly KnowledgeBaseArticle[] = [
  {
    id: 'kb-black-screen',
    category: 'Troubleshooting Guides',
    title: 'Black Screen on Boot (Power On & Fans Running)',
    summary:
      'Step-by-step triage when a workstation powers on mechanically with zero video output.',
    steps: [
      '1. Ask clarifying intake questions: check monitor LED color (solid green/white vs amber standby), POST beep codes, and whether the desk or cables were recently moved.',
      '2. Verify physical power and display connections: confirm monitor power cord, DisplayPort/HDMI seating at both GPU and monitor, and correct input source selection.',
      '3. Check Device Manager maintenance history for recent hardware changes, GPU driver patches, or recurring video faults.',
      '4. Test with a verified spare cable or monitor port. If video restores cleanly, document resolution and confirm with the user; if display remains dark or unstable after cable verification, escalate to Tier 2 Hardware and arrange temporary workstation continuity.',
    ],
  },
  {
    id: 'kb-diagnostic-sop',
    category: 'Approved Diagnostic Procedures',
    title: 'Standard Tier 1 Intake & Verification Procedure',
    summary:
      'How Nexa IT technicians isolate root causes before choosing resolution or escalation.',
    steps: [
      'Always collect symptom scope before acting: single user vs multi-user department impact.',
      'Check Network Monitor before escalating seemingly unrelated portal, internet, and printer tickets from the same floor.',
      'Link correlated incident reports under a single parent incident ID and raise priority based on business impact.',
      'Record every diagnostic check executed in Help Desk Work History so Tier 2 teams never repeat Tier 1 work.',
    ],
  },
  {
    id: 'kb-escalation-matrix',
    category: 'Escalation Procedures',
    title: 'Tier 1 to Tier 2 Escalation & Executive Communication Rules',
    summary:
      'When to escalate hardware/network incidents and how to brief leadership accurately.',
    steps: [
      'Hardware bench faults (suspected GPU, motherboard, or PSU failure after cable checks) -> Escalate to Tier 2 Hardware Engineering.',
      'Switch uplink/fiber or multi-user VLAN outages -> Escalate immediately to Tier 2 Network Engineering with switch asset ID and scope.',
      'Executive / Manager updates: State confirmed scope, current active steps, and escalation owner. NEVER promise an unconfirmed resolution time or guarantee completion before Network Engineering confirms repair.',
    ],
  },
  {
    id: 'kb-software-policy',
    category: 'Software Approval Policy',
    title: 'Approved Software Catalog & Unapproved Download Policy (SEC-POL-04)',
    summary:
      'Mandatory security controls governing internet software download requests.',
    steps: [
      'Technicians must NEVER install software from unverified third-party internet URLs, even when an employee states the task is urgent.',
      'Verify whether the requested title is listed on Nexa’s Approved Software Catalog. If absent, politely decline direct installation.',
      'Offer immediate approved alternatives from Company Software Center or route a formal exception request to Information Security & IT Manager Ahmad.',
      'Document the policy check, requester response, and outcome directly in the Help Desk ticket.',
    ],
    approvedAlternatives: [
      'NexaPDF Studio (Enterprise Licensed — pre-vetted PDF editor & converter)',
      'LibreOffice Draw (Approved Open-Source PDF/Document Editor)',
      'Microsoft Edge / Print-to-PDF Enterprise Utility',
    ],
  },
  {
    id: 'kb-acceptable-use',
    category: 'IT Policies',
    title: 'Endpoint Security & Change Accountability Policy',
    summary:
      'Core security hygiene and shift documentation expectations for Support Technicians.',
    steps: [
      'Maintain accurate asset status updates in Device Manager whenever hardware is unavailable or restored.',
      'Every resolved or escalated ticket must include diagnostic findings and clear user-facing communication.',
      'End-of-shift reports at 15:00 must accurately reflect handled, resolved, escalated, and open ticket counts plus remaining operational risks.',
    ],
  },
];

/**
 * Internal simulated emails unlocked across the 09:00–17:00 shift.
 */
export const INITIAL_IT_MAIL_MESSAGES: readonly ItMailMessage[] = [
  {
    id: 'mail-it-0900',
    folder: 'inbox',
    senderName: 'Ahmad Al-Masri',
    senderEmail: 'ahmad@nexatech.demo',
    recipientName: 'Junior IT Support Technician',
    recipientEmail: 'support.tier1@nexatech.demo',
    subject: 'Welcome to Your 09:00–17:00 Shift at Nexa Technology Services',
    body:
      'Good morning and welcome to the Tier 1 IT Support desk at Nexa Technology Services.\n\nPlease monitor the Help Desk queue throughout your 09:00–17:00 shift, follow ticket priority and SLA guidelines, consult the Knowledge Base before making policy or escalation calls, and document every diagnostic step clearly.\n\nLet me know once you have reviewed your queue and are ready for incoming tickets.',
    simulatedTimestamp: '09:00',
    unlockAtMinutes: 0,
    read: false,
  },
  {
    id: 'mail-it-0912',
    folder: 'inbox',
    senderName: 'Samer Haddad',
    senderEmail: 'samer.haddad@nexatech.demo',
    recipientName: 'Junior IT Support Technician',
    recipientEmail: 'support.tier1@nexatech.demo',
    subject: 'URGENT: Desktop screen black — Accounting report due before noon (IT-001)',
    body:
      'Hi IT Support,\n\nI turned on my desktop PC (NX-WS-ACC-042) this morning and the fans are spinning, but the monitor stays completely black. I have a critical monthly accounting report due before 12:00.\n\nCan you help check what is happening as soon as possible?\n\nThanks,\nSamer Haddad (Accounting)',
    simulatedTimestamp: '09:12',
    unlockAtMinutes: 12,
    relatedTicketCode: 'IT-001',
    read: false,
  },
  {
    id: 'mail-it-1035-ahmad',
    folder: 'inbox',
    senderName: 'Ahmad Al-Masri',
    senderEmail: 'ahmad@nexatech.demo',
    recipientName: 'Junior IT Support Technician',
    recipientEmail: 'support.tier1@nexatech.demo',
    subject: 'HR Outage Reports & Upcoming Leadership Meeting (IT-002)',
    body:
      'Hi,\n\nI noticed multiple HR colleagues just submitted connectivity, ERP, and printer tickets at the same time. We have an important leadership meeting starting shortly and HR needs their briefing materials.\n\nPlease determine whether these reports share a single root cause, set priority appropriately, escalate to Network Engineering if needed, and send me a status update. Please only share confirmed facts—do not promise a resolution time until Network Engineering confirms it.\n\n— Ahmad',
    simulatedTimestamp: '10:38',
    unlockAtMinutes: 95,
    relatedTicketCode: 'IT-002A',
    read: false,
  },
  {
    id: 'mail-it-1230-tariq',
    folder: 'inbox',
    senderName: 'Tariq Mansoor',
    senderEmail: 'tariq.mansoor@nexatech.demo',
    recipientName: 'Junior IT Support Technician',
    recipientEmail: 'support.tier1@nexatech.demo',
    subject: 'Need QuickPDF Pro installed right away! (IT-003)',
    body:
      'Hi IT,\n\nI really need QuickPDF Pro Converter installed on my laptop immediately for a 13:30 client presentation. Here is the direct download link I found online: http://fast-pdf-free-dl.example/setup.exe\n\nPlease bypass the wait and install it right now—I do not have time for a long approval process!\n\nTariq Mansoor (Marketing)',
    simulatedTimestamp: '12:30',
    unlockAtMinutes: 210,
    relatedTicketCode: 'IT-003',
    read: false,
  },
  {
    id: 'mail-it-1500-ahmad',
    folder: 'inbox',
    senderName: 'Ahmad Al-Masri',
    senderEmail: 'ahmad@nexatech.demo',
    recipientName: 'Junior IT Support Technician',
    recipientEmail: 'support.tier1@nexatech.demo',
    subject: 'Action Required: 15:00 Final Shift Report',
    body:
      'Hi,\n\nAs we approach the final stretch of your shift, please prepare and submit your Final Shift Report in the Help Desk app covering:\n- Total tickets handled\n- Resolved, escalated, and open ticket counts\n- Important diagnostic findings\n- Recommendations and remaining risks\n\nOnce submitted, complete any remaining shift tasks and submit your session.\n\n— Ahmad',
    simulatedTimestamp: '15:00',
    unlockAtMinutes: 360,
    read: false,
  },
];
