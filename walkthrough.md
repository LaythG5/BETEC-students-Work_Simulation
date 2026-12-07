# Security Summary

**Reviewed Files**: 108 TypeScript/TSX source files + lockfile dependencies (`333` packages)
**Issues Resolved**: 3

> **Prototype Scope Note:** WORKSIM is a hackathon MVP prototype using browser `LocalStorage` persistence and seeded passwordless demo accounts (`src/modules/auth/seedData.ts`). Client-side storage controls protect application logic and workflow boundaries within the UI/store layer, while production deployment requires moving authentication, authorization, and persistence to a backend API.

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Simulation State Locking | `src/modules/simulations/it/itWorkspaceStore.ts`, `src/modules/simulations/business/businessWorkspaceStore.ts` | `56` / `57` | Track workspace store actions updated tickets, spreadsheets, finances, files, and mail drafts without checking whether the owning simulation session was `InProgress`, allowing paused or already-submitted sessions to be modified. | Medium | Fixed | Added `isSessionMutable(sessionId)` guards on every mutating store action and enforced `isReadOnly` input/submit locks across all IT and Business track applications. |
| Destructive Governance Action | `src/modules/admin/AdminDashboardPage.tsx` | `336` | Clicking **Reset Demo Data** immediately wiped modified demo accounts and class track assignments without an explicit confirmation dialog. | Low | Fixed | Gated `handleResetDemo()` behind `<ConfirmDialog destructive ... />` requiring explicit administrator confirmation. |
| Desktop Stacking Context Isolation | `src/modules/desktop/DesktopShell.tsx` | `122` | The desktop workspace container lacked an isolated stacking context, letting high window `zIndex` values overlap and intercept clicks intended for the application launcher overlay (`StartMenu`) or header controls. | Low | Fixed | Added `relative z-10 isolate` to `<main>` so managed window z-indices remain strictly below top navigation (`z-30`), taskbar (`z-40`), and launcher/notification panels (`z-50`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Role & Record Access Control | `src/modules/auth/authorization.ts`, `src/modules/students/studentService.ts`, `src/modules/teachers/teacherService.ts`, `src/modules/admin/adminService.ts` | Every protected service method enforces `assertHasRole`, `assertCanAccessStudentRecord`, and `assertCanAccessClassGroup` centrally—blocking cross-student, cross-cohort teacher, and non-admin privilege escalation regardless of UI state. |
| Untrusted Spreadsheet Formulas | `src/modules/simulations/business/formulaEngine.ts` | Evaluates formulas with an explicit recursive-descent tokenizer and parser (`SUM`, `AVERAGE`, `MIN`, `MAX`, arithmetic, percentages, cell references) rather than `eval()` or `Function()`. Unknown identifiers, cycles, and divide-by-zero return safe `#ERROR!`, `#REF!`, or `#DIV/0!` cell values without code execution. |
| Storage Deserialization & Tampering | `src/services/storage/localStorageAdapter.ts`, `src/modules/simulations/core/schemas.ts`, `src/modules/assessment/schemas.ts` | All reads pass through `readValidatedStorage` with strict Zod schema validation; malformed or tampered `LocalStorage` payloads fail safely and reset corrupted session keys cleanly. |
| Session Validation on Restore | `src/modules/auth/authService.ts` | Restored auth sessions are schema-validated (`AuthSessionSchema`), expiration-checked, and cross-checked against `user.isActive` and `user.role === session.role`. |
| Confidential Client Disclosure Check | `src/modules/simulations/business/businessRules.ts` | External client correspondence scans message text for internal cost/margin indicators (`JOD 510`, `40%`, `margin`, `internal financial`) and warns before transmission. |
| Assessment & Audit Integrity | `src/modules/assessment/assessmentService.ts` | Automated rubric scores (`originalTotalScore`, competency `originalScore`) cannot be overwritten by instructors; adjustments append separate `ScoreAdjustmentRecord` and `AssessmentAuditEntry` items requiring mandatory rationale and prior `evidenceInspected` sign-off. |
| Package Dependencies | `bun.lock` | Lockfile dependency audit (`bun audit`) checked `333` packages with `0` known vulnerabilities reported. |

---

## PoC Verification

### 1. Simulation Workspace Mutation After Pause or Submission Blocked
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing state-transition lock on workspace store mutations |
| Impact | Medium |
| Affected File | `src/modules/simulations/it/itWorkspaceStore.ts:56`, `src/modules/simulations/business/businessWorkspaceStore.ts:57` |
| Test Scenario | Pause an `InProgress` session or submit deliverables (`Status = Submitted`), then attempt `runTicketDiagnostic(...)` in IT or `updateSpreadsheetCell(...)` in Business. |

#### How It Was Fixed
Added `isSessionMutable(sessionId)` which reads the authoritative session status from `SimulationEngine` and rejects every mutating store action unless `session.status === SimulationStatus.InProgress`, paired with UI `disabled={isReadOnly}` controls.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller invokes `runTicketDiagnostic(...)` on a `Paused` session (`sim-it`) or `updateSpreadsheetCell(...)` on a `Submitted` session (`sim-bus`). | Mutation enters workspace store action |
| 2 | `isSessionMutable(current.sessionId)` checks `SimulationEngine.getSessionState(sessionId)` at `itWorkspaceStore.ts:56` / `businessWorkspaceStore.ts:57`. | `status !== SimulationStatus.InProgress` returns `false` |
| 3 | Guard returns `null` before updating state or saving to `StorageAdapter`; regression suite `auditRegression.test.ts` asserts cell/ticket state remains unchanged. | **Blocked Safely** |

### 2. Cross-Role Authorization & Unsafe Spreadsheet Formula Handling
#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-cohort / cross-student record access & untrusted formula input |
| Impact | High |
| Affected File | `src/modules/auth/authorization.ts:154`, `src/modules/simulations/business/formulaEngine.ts` |
| Test Scenario | (a) Teacher `usr-teacher-1` (`CS-204`) requests `getTeacherStudentDetail(teacher1, 'usr-student-3')` (`BUS-310`), or Student 2 starts/reads Student 1's session; (b) User enters `=alert(1)` or `=10/0` in Business Spreadsheet. |

#### How It Was Fixed
`getStudentDashboardOverview`, `getTeacherStudentDetail`, and `SimulationEngine` validate ownership and assigned class lists centrally via `authorization.ts`; `evaluateSpreadsheetFormula` tokenizes only numeric literals, arithmetic symbols, cell ranges, and four allow-listed aggregate functions.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `usr-teacher-1` attempts to access `usr-student-3` (`BUS-310`) via `teacherService.getTeacherStudentDetail`. | `assertCanAccessStudentRecord` checks class assignment intersection |
| 2 | `'cls-bus-310'` is absent from `teacher1.assignedClassIds` (`['cls-cs-204']`). | `AuthorizationError` thrown before reading records |
| 3 | `=alert(1)` or `=10/0` is passed to `evaluateSpreadsheetFormula`. | Parser rejects unknown identifier (`#ERROR!`) / zero divisor (`#DIV/0!`) without executing code |
| 4 | Both access escalation and formula evaluation attempts fail closed (`auditRegression.test.ts`). | **Handled Safely** |
