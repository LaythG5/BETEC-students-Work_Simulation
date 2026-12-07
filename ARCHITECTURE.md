# WORKSIM Architecture & Module Boundaries

**WORKSIM** — *From Classroom Skills to Workplace Readiness*

> **Prototype Scope Notice:** WORKSIM is currently implemented as a hackathon MVP prototype using browser `LocalStorage` persistence and passwordless demonstration accounts. Production deployment requires server-side authentication, authorization, persistence, and tamper-evident audit logging.

## 1. Architectural Overview

WORKSIM is organized as a modular React + TypeScript application enforcing strict separation between pure domain logic, persistence adapters, Zustand state stores, reusable UI components, and route views. All source modules under `src/` form an acyclic dependency graph (`0` circular imports across 108 source files).

```text
src/
  app/
    config/              # Platform constants, LocalStorage keys, track catalog
    providers/           # Root React providers & session restoration
    routes/              # Role-guarded React Router definitions
  components/
    layout/              # AppShell navigation, role header, explicit sign-out
    ui/                  # Reusable accessible UI primitives (Alert, Badge, Button, ConfirmDialog, DataTable, Dropdown, EmptyState, ErrorState, Input, LoadingState, Modal, Progress, SurfaceCard, Tabs, Textarea, Toast, Tooltip)
  modules/
    auth/                # Demo AuthService, Zod schemas, central RBAC assertions, Login/Error views
    students/            # Ownership-scoped StudentService & StudentDashboardPage
    teachers/            # Class-scoped TeacherService, TeacherDashboardPage, EvidenceInspectorPanel, ScoreAdjustmentModal, TeacherReviewWorkspace
    admin/               # Admin governance service & AdminDashboardPage (demo users, class tracks, audit logs)
    desktop/             # Generic DesktopShell, DesktopTaskbar, DesktopWindow, StartMenu, NotificationCenter, useDesktopStore
    evidence/            # Read-only EvidenceService & SessionEvidenceBundle aggregator across tracks
    assessment/          # Teacher-in-the-loop assessment review, non-destructive score adjustments, structured feedback, release gate, audit ledger
    notifications/       # Colleague notification delivery helpers
    simulations/
      core/              # SimulationEngine, ClockService, ScenarioService, AssessmentEngine, TaskService, EvidenceCaptureService, SimulationRunnerApp, SimulationLedgerApp
      it/                # IT WORKSIM track (Nexa Technology Services): seed data, rules, workspace store, desktop app registry, 6 IT apps
      business/          # Business WORKSIM track (Nexa Business Solutions): seed data, safe recursive-descent formulaEngine, rules, workspace store, desktop app registry, 6 Business apps
      workspace/         # Top-level SimulationWorkspacePage composition shell (mounts DesktopShell with active track apps and Pause/Resume/Exit controls)
  services/
    storage/             # StorageAdapter interface + LocalStorageAdapter / MemoryStorageAdapter + Zod readers
  store/                 # useAuthStore bridging AuthService to React
  types/                 # Shared domain enums, entity interfaces, error classes
  utils/                 # Shared formatting and utility helpers
  test/                  # Vitest + jsdom global test setup
```

## 2. Dependency Boundaries

1. **Shared Domain Types (`src/types`)**: Zero imports from React, Zustand, or storage adapters.
2. **Persistence Abstraction (`src/services/storage`)**: Domain services accept a `StorageAdapter` interface (`LocalStorageAdapter` in the browser, `MemoryStorageAdapter` in Vitest suites) paired with Zod schema validation (`readValidatedStorage`, `writeValidatedStorage`). Malformed or tampered JSON fails closed safely without crashing callers.
3. **Authentication & Central Authorization (`src/modules/auth`)**: Every protected domain read and mutation enforces `assertHasRole`, `assertCanAccessStudentRecord`, and `assertCanAccessClassGroup` in pure TypeScript services independently of UI visibility.
4. **Shared Desktop Shell (`src/modules/desktop`)**: `DesktopShell` accepts dynamic `SimulationApplication[]` registrations filtered by user role and renders windows inside an isolated `z-10` workspace stacking context below the top bar (`z-30`), taskbar (`z-40`), and launcher/notification drawers (`z-50`). Contains zero IT or Business logic.
5. **Independent Tracks (`src/modules/simulations/it`, `src/modules/simulations/business`)**: Each track registers its own `Scenario`, `SimulationApplication[]`, workspace store, and evaluation rules on top of `simulations/core` without cross-track coupling.
6. **Composition Boundary (`src/modules/simulations/workspace`)**: `SimulationWorkspacePage` sits above both `desktop` and `simulations/core` + track registries so `simulations/core` remains strictly independent of UI desktop composition.
7. **Deterministic Evidence & Assessment (`src/modules/evidence`, `src/modules/assessment`)**: Evidence bundles aggregate immutable session actions and track artifacts in read-only structures. Instructor overrides record separate `ScoreAdjustmentRecord` audit entries while keeping `originalTotalScore` and automated competency scores permanently intact until explicit release (`scoreReleased = true`).

## 3. Demonstration Authentication & Security Model

- **Hackathon Demo Mode**: Authentication uses seeded fictional accounts (`src/modules/auth/seedData.ts`) and browser `LocalStorage` persistence behind `StorageAdapter`. No real passwords, credentials, or external secrets are stored or transmitted.
- **Session Restoration**: Persisted sessions (`worksim.auth.session.v1`) are validated with Zod (`AuthSessionSchema`), checked for expiration, and re-verified against active user state (`user.isActive && user.role === session.role`). Invalid sessions clear immediately.
- **Spreadsheet Formula Safety**: `formulaEngine.ts` implements an explicit recursive-descent tokenizer and parser (`SUM`, `AVERAGE`, `MIN`, `MAX`, arithmetic operators, percentages, cell references) with cycle detection and `#DIV/0!` / `#REF!` / `#ERROR!` guards—never `eval()` or `Function()`.
- **Prototype Boundary**: Client-side `LocalStorage` state can be modified in browser developer tools by a local user. Production deployment requires moving persistence, session verification, and role authorization to a backend API and database.
