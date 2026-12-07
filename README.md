# WORKSIM — From Classroom Skills to Workplace Readiness

WORKSIM is a workplace simulation and competency assessment platform built as a **hackathon MVP prototype**. Students sign in to a role-scoped portal, enter an interactive virtual desktop inside a fictional company, respond to timed workplace scenarios using realistic domain applications, generate verifiable evidence artifacts, and receive transparent, instructor-reviewed competency assessments.

> **Prototype Disclaimer:** This hackathon MVP uses browser `LocalStorage` behind an interchangeable `StorageAdapter` and passwordless demonstration accounts. It is **not** a production authentication or persistence system; see **Known Limitations** and **Future Production Requirements** below.

---

## Product Overview

Unlike traditional multiple-choice LMS quizzes, WORKSIM evaluates applied workplace judgment across a full `09:00–17:00` simulated shift:
- Students triage incidents, inspect telemetry, write emails, build spreadsheet formulas, reconcile financial discrepancies, and submit structured deliverables.
- Instructors monitor live progress across assigned cohorts only, inspect immutable evidence records, write coaching feedback, optionally adjust automated scores with mandatory documented justification, and control when scores release to students.
- Administrators govern demo users, cohort track assignments, and centralized audit logs.

---

## Core Features

- **Role-Based Workspaces & Access Control**: Strict service-layer RBAC separating `Student`, `Teacher` (class-scoped), and `Admin` capabilities across routes, services, and state stores.
- **Reusable OS-Style Virtual Desktop**: Dynamic application registration (`DesktopShell`), multi-window z-index focus management, minimize/maximize/restore/close controls, searchable launcher (`StartMenu`), shift clock, taskbar window switcher, and notification tray.
- **Dual Independent Simulation Tracks**:
  - **IT WORKSIM (`Nexa Technology Services`)**: Help Desk, Device Manager, Network Monitor, Knowledge Base, Mail, Tasks, Performance.
  - **Business WORKSIM (`Nexa Business Solutions`)**: Mail, Spreadsheet (safe formula parser + live bar chart), Finance (KPIs, anomaly log, Investment A vs B, Combined Report, 16:15 Management Review), Files, Tasks, Performance.
- **Session Lifecycle & State Integrity**: Start, pause, resume, deterministic clock advancement, reload hydration from `LocalStorage`, and store/UI mutability locks whenever a shift is paused, completed, submitted, or assessed.
- **Teacher-in-the-Loop Assessment & Transparency**: Evidence-gated instructor review (`evidenceInspected` check before adjustment/sign-off), structured feedback, immutable original automated scores alongside documented score adjustments, append-only audit trails, and explicit student release gating.

---

## Architecture

WORKSIM enforces modular domain separation with **zero circular dependencies** (`108` TypeScript source files, `0` cycles):
- **Shared Core (`src/modules/simulations/core`)**: Reusable `SimulationEngine`, `ClockService`, `ScenarioService`, `TaskService`, `EvidenceCaptureService`, `AssessmentEngine`, Zustand `useSimulationStore`.
- **Virtual Desktop (`src/modules/desktop`)**: Track-agnostic desktop window manager (`DesktopShell`) with an isolated `z-10` window stacking context beneath header (`z-30`), taskbar (`z-40`), and overlays (`z-50`).
- **Track Modules (`src/modules/simulations/it`, `src/modules/simulations/business`)**: Self-contained seed data, domain rules, Zustand workspace stores, and UI apps.
- **Workspace Composition (`src/modules/simulations/workspace`)**: `SimulationWorkspacePage` bridges router sessions, desktop shell, and active track applications.
- **Assessment & Evidence (`src/modules/evidence`, `src/modules/assessment`)**: Read-only evidence extraction, competency scoring, score adjustment ledger, and instructor release workflow.

For detailed dependency boundaries, see [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## Technology Stack

- **Frontend Framework**: React 19, TypeScript 7 (strict mode, `noUncheckedIndexedAccess`), Vite 8, React Router 7
- **State & Validation**: Zustand 5, Zod 4
- **Styling & Icons**: Tailwind CSS v4, Lucide React
- **Persistence Abstraction**: Browser `LocalStorage` (`LocalStorageAdapter`) and in-memory test storage (`MemoryStorageAdapter`)
- **Testing & QA**: Vitest 5, Testing Library (`@testing-library/react`), `jsdom`, Playwright Chromium headless verification

---

## Installation Instructions

Prerequisites: Node.js 20+ (or Bun 1.x) and npm or bun.

```bash
# Install project dependencies
npm install
# or
bun install
```

Check `.env.example` if configuring optional server environment variables (no external secrets are required to run the local WORKSIM prototype).

---

## Development Instructions

```bash
# Start the Vite development server on http://localhost:3000
npm run dev

# Run TypeScript strict type-checking (zero errors required)
npm run lint

# Run the full Vitest unit & integration test suite
npm test

# Build production bundle
npm run build
```

---

## Demo Accounts (Seeded Prototype Data)

All demonstration accounts are fictional, contain no passwords, and are seeded in browser `LocalStorage`. Select any user on `/login` or enter their demo email:

| Role | Display Name | Demo Email | Assigned Scope |
|---|---|---|---|
| **Student** | Maya Lin | `maya.lin@worksim.demo` | `CS-204` (`IT WORKSIM`, `Business WORKSIM`) |
| **Student** | Marcus Vance | `marcus.vance@worksim.demo` | `CS-204` (`IT WORKSIM`) |
| **Student** | Priya Nair | `priya.nair@worksim.demo` | `BUS-310` (`Business WORKSIM`) |
| **Teacher** | Dr. Elena Rostova | `elena.rostova@worksim.demo` | Class `CS-204` only |
| **Teacher** | Prof. David Okafor | `david.okafor@worksim.demo` | Class `BUS-310` only |
| **Admin** | Jordan Alvarez | `jordan.alvarez@worksim.demo` | Platform governance (`demo users`, `classes`, `audit log`) |

---

## Simulation Tracks

### 1. IT WORKSIM — Nexa Technology Services
Role: **Junior IT Support Technician** (Manager: Ahmad, `09:00–17:00`)
- **Onboarding (09:00)**: Acknowledge shift brief via Internal Mail.
- **IT-001 (09:12)**: Triage Samer's blank-screen desktop (`NX-WS-ACC-042`) using Device Manager and Help Desk diagnostics before noon.
- **IT-002 (10:35)**: Trace multi-department HR outage (`NX-SW-HR-02`) in Network Monitor, group correlated tickets under `IT-002`, and escalate to Tier 2 Network Engineering.
- **IT-003 (12:40)**: Evaluate Tariq's unapproved installer request against Knowledge Base `Software Approval Policy` and document compliant alternatives.
- **15:00 Final Shift Report**: Reconcile handled/resolved/escalated/open counts and summarize findings, recommendations, and remaining risks.

### 2. Business WORKSIM — Nexa Business Solutions
Role: **Junior Business Operations Associate** (Manager: Sarah Mitchell, `09:00–17:00`)
- **Onboarding (09:00)**: Reply to Sarah Mitchell's Q4 operations briefing.
- **BUS-001 (09:45)**: Complete `Spreadsheet` formulas (`=SUM(...)`, margin checks), detect the `+650%` External Logistics Surcharge (`JOD 9,000` vs `JOD 1,200`) anomaly in `Finance`, and summarize to Sarah.
- **BUS-002 (11:15)**: Reconcile PO (`10` units), Invoice (`12` units), and Internal Dispatch (`10` units -> `JOD 1,700` variance) in `Files` and respond to external client Daniel without leaking internal unit cost/margin.
- **BUS-003 (12:30)**: Compare Investment Proposal A (`12%`) vs Proposal B (`22%`) across payback, risk, cash flow, downside, and strategy (both options scored neutrally on reasoning quality).
- **BUS-004 (14:30) & 16:15 Review**: Submit the Combined Business Report and defend the biggest risk and mitigation for your selected proposal.

---

## Assessment Methodology

1. **Deterministic Evidence Collection**: Every completed diagnostic check, policy acknowledgment, email, spreadsheet snapshot, reconciliation log, investment defense, and final report records a typed `EvidenceRecord` with criteria point allocations (`assessmentRules`) and task completion hooks (`TaskService`).
2. **Pre-Release Confidentiality**: Automated scores (`originalTotalScore` out of `100`) are computed deterministically at submission and remain hidden from the student (`Pending Instructor Release`) until reviewed and released.
3. **Teacher-in-the-Loop Moderation**: Instructors must inspect supporting evidence before marking reviewed or adjusting a competency score. Score adjustments preserve original automated rubric scores alongside `revisedCompetencyScore`, a mandatory adjustment reason, evidence citation, and timestamped audit entry.

---

## Known Limitations

- **Client-Side Persistence**: All sessions, assessments, audit logs, and accounts reside in browser `LocalStorage` under `worksim.*` keys; clearing browser storage or switching browsers resets state.
- **Simulated Time Advancement**: Shift progression advances deterministically via instructor/student `+15m` and `Next Shift Event` controls rather than real-time background wall clocks.
- **Single-Browser Evaluation**: Multi-role evaluation (Student -> Teacher -> Admin) runs sequentially in one browser context or separate browser profiles rather than syncing across devices.

---

## Future Production Requirements

1. **Server-Side Auth & Sessions**: Replace demo role selection and `LocalStorage` auth records with OIDC / SSO / hashed credential authentication and HTTP-only signed session cookies or short-lived JWTs.
2. **Backend API & Relational/Document DB**: Replace `LocalStorageAdapter` with a server-enforced persistence layer (PostgreSQL + Drizzle/Prisma or managed document store) implementing `StorageAdapter` / repository interfaces.
3. **Server-Enforced RBAC & Audit Immutability**: Enforce all role checks, cohort scoping, evidence immutability, and append-only audit logging (`assessment_audit_log`) on trusted API endpoints.
4. **Automated Accessibility & E2E CI**: Wire Vitest and Playwright headless regression suites into continuous integration before deployment.
