# Frontend Development Plan — Requirements 116 to 122

This document defines how Requirements **116–122** (Calendar OAuth Synchronization, Role-Targeted Notifications & Deadline Reminders, Consecutive Probation Warning Surface, and the Coordinator Pending-Work Dashboard) must be developed in the frontend (`frontend/`).

It aligns with the established frontend architecture (`src/pages/`, `src/features/`, `src/components/`, `src/hooks/`, `src/lib/`), the [`Jadwal-Brand-Guide.pdf`](./Jadwal-Brand-Guide.pdf) visual design rules, and the backend contracts defined in [`../../backend/docs/DevelopmentPlan-Req116-122.md`](../../backend/docs/DevelopmentPlan-Req116-122.md).

---

## 1. Requirements Scope & Frontend Impact Summary

| Req # | Depends On | Actor(s) | User Story | Frontend Surface & Responsibilities |
| :--- | :--- | :--- | :--- | :--- |
| **116** | `1` | Normal Student / Advising Student | Connect my account to a supported third-party calendar using OAuth and synchronize my processed schedule | Extend `MySchedulePage` (`src/features/schedule/`) with an OAuth Calendar Connect / Disconnect / Sync control next to PDF & Print export actions, plus an OAuth callback handler. Never ask for a calendar password. Disable sync with an explanatory `<Tooltip>` whenever the schedule is missing or not yet processed. |
| **117** | `5` | Normal Student / Advising Student | Receive notifications about open or completed group-based schedule swaps, advising schedule review and slot-change decisions, schedule processing or reopening, extra-hours decisions, payments, deferred charges, refunds, graduation-plan decisions, and exit-exam decisions | Extend `NotificationsPage` and `src/features/notifications/` with human-readable notification type labels, semantic category pills, `All` / `Unread` filtering, and role-aware deep-linking (`related.model` + `related.id`) to the student's schedule, requests, or wallet. |
| **118** | `53` | Advising Student | Receive a warning email after remaining on probation for two consecutive semesters | Primary delivery is an automated email sent to the student's GUC inbox (`*@student.guc.edu.eg`). In-app, surface a clear non-dismissible warning callout on the advising student's academic standing card when `consecutiveProbationSemesters >= 2`, and expose a Coordinator/Admin trigger action if needed. |
| **119** | `5` | Advisor | Receive notifications when I am assigned an advising student or when an assigned student submits or withdraws a slot-change request | Render Advisor-specific notification cards on `NotificationsPage` with direct navigation to the assigned student's advising workspace (`/advisor/advising/:studentId`). |
| **120** | `5` | Coordinator | Receive notifications when a graduation plan is submitted or when an exit-exam, mandatory-course removal, extra-hours, or financial-reversal request requires action | Render Coordinator-specific actionable notification cards on `NotificationsPage` linking directly to `/coordinator/removal-requests`, `/extra-hours`, or the relevant student/request workspace, updating `UnreadBadge` immediately via `NOTIFICATIONS_CHANGED`. |
| **121** | `6` | Advisor / Coordinator | Receive reminders before the advising deadline for assigned schedules that remain open | Render urgent deadline reminder notifications (`bg-pill-urgent`) on `NotificationsPage` linking Advisors to `/advisor/advising` (filtered to open schedules) and Coordinators to the Pending-Work Dashboard (`/coordinator`). |
| **122** | `1` | Coordinator | View a pending-work dashboard showing every student's workflow status, blocking step, and requests awaiting action, grouped by student type, request type, and Advisor | Replace the placeholder `/coordinator` view with `CoordinatorDashboardPage` backed by a new `src/features/coordinator-dashboard/` module displaying read-only system-derived statuses, blocking steps, three interactive grouping views (by Student Type, by Request Type, by Advisor), and a filterable/paginated student worklist. |

---

## 2. Frontend Architecture & Conventions

### 2.1 Stack
- **Framework**: React 19 + Vite 8 + TypeScript (`strict: true`, `verbatimModuleSyntax: true`)
- **Routing**: React Router 8 (`BrowserRouter`, `<ProtectedRoute roles={[...]} />`, route constants in `src/lib/routes.ts`)
- **Styling & UI**: Tailwind CSS v4 + `@base-ui/react` / shadcn (`base-nova`) + `lucide-react` icons
- **Path Alias**: Always import internal modules via `@/*` (mapped to `./src/*`), and use `import type { ... }` for type-only imports (`verbatimModuleSyntax`).

### 2.2 Modular Layer Structure & File Creation Order
Every feature follows a strict separation between route pages, feature modules, and shared UI primitives:

```text
src/lib/routes.ts (if adding routes)
  → src/features/<feature>/types.ts
  → src/features/<feature>/api.ts
  → src/features/<feature>/labels.ts & filters.ts & utils.ts
  → src/features/<feature>/hooks/use*.ts
  → src/features/<feature>/components/*.tsx
  → src/features/<feature>/index.ts (barrel export)
  → src/pages/*Page.tsx (thin page composition)
  → src/App.tsx & src/lib/navigation.ts
```

1. **`src/pages/*Page.tsx` (Thin Route Pages)**:
   - Responsible for page-level state orchestration, URL query synchronization (`useSearchParams`), and layout composition (`PageHeader`, `SectionCard`, `ListPanel`, `ResourceContent`, `Pagination`).
   - Must **not** contain raw `fetch` calls or inline complex table/card markup that belongs in `src/features/<feature>/components/`.
2. **`src/features/<feature>/` (Feature Modules)**:
   - `types.ts`: Strict TypeScript interfaces matching backend `{ success: true, data, meta? }` payloads.
   - `api.ts`: Functions calling `apiRequest<T>`, `apiRequestPage<T, M>`, or `apiDownload` from `@/lib/api`. Never call `fetch()` directly in components.
   - `labels.ts` / `utils.ts` / `filters.ts`: Pure mapping tables and helper functions (no raw `UPPER_SNAKE_CASE` enum strings may ever be rendered directly to users).
   - `components/`: Focused, reusable `PascalCase.tsx` presentation and interaction components.
   - `index.ts`: Explicit barrel file exporting only the public surface consumed by `src/pages/*Page.tsx`.
3. **Data Fetching & Error Handling**:
   - Use `useApiResource(() => ..., [deps])` from `@/hooks/useApiResource` for declarative loading/error/refetch lifecycles, paired with `<ResourceContent loading={loading} error={error} onRetry={refetch}>`.
   - Use `useServerSortedPage` or `useClientPagination` from `@/hooks/` for paginated tables.
   - Catch `ApiError` from `@/lib/api` in mutation handlers and display user-friendly messages via `<Alert variant="error">`.

### 2.3 Jadwal Brand & Visual Design Rules ([`Jadwal-Brand-Guide.pdf`](./Jadwal-Brand-Guide.pdf))
- **Typography**:
  - Headings (`PageHeader`, `SectionCard` titles, metric values): `font-heading` (`Fraunces Variable`, weight `600`, tight tracking).
  - Body, tables, filters, badges, buttons, and metadata: `font-sans` (`Source Sans 3 Variable`).
- **Earth Palette & Semantic Tokens (`src/index.css`)**:
  - Use theme CSS variables (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `bg-secondary`, `bg-pill`, `bg-pill-urgent`, `bg-passed`, `bg-failed`) so all four themes (`espresso`, `light`, `sage`, `dark`) remain accessible.
  - **Contrast Rule**: Never place small body text on Tan (`#A98467` / `bg-pill-urgent` with low-contrast text); reserve `bg-pill-urgent` (`text-pill-urgent-foreground`) for urgent badges, deadline pills, and high-priority blockers.
  - **Paper, Not Glass**: Use flat warm surfaces (`bg-card`, `border border-border`, `rounded-xl`), subtle hover transitions, and generous whitespace (`p-4` to `p-6`, `gap-4`). Do not introduce neon status colors or glassmorphism blurs.
- **Disabled Controls**:
  - Whenever an action is unavailable because of workflow state (e.g., syncing an unprocessed schedule), render the button with `aria-disabled="true"` and wrap it in `<Tooltip content={disabledReason}>` so the user understands why it is disabled (matching `ScheduleExportActions.tsx`).

---

## 3. Detailed Feature Implementation Plans

---

### 3.1 Requirement 116 — Third-Party Calendar OAuth & Processed Schedule Sync

#### User Flow & UX Specification
1. **Location**: Inside `MySchedulePage.tsx` header actions, alongside `Download PDF` and `Print` in `ScheduleExportActions.tsx`.
2. **States**:
   - **Schedule Not Processed / Missing (`disabledReason` is truthy)**:
     - The `"Sync to Calendar"` button is rendered in a muted `aria-disabled` state wrapped in `<Tooltip content={disabledReason}>` (e.g., *"Your schedule is still in progress (Pending Approval). Export and calendar sync unlock once it is processed."*).
   - **Not Connected to Calendar (`status.connected === false`)**:
     - Clicking `"Connect Calendar"` opens a compact `<Dialog>` (`CalendarSyncDialog.tsx`) allowing the student to select a supported OAuth provider (`Google Calendar` or `Microsoft Outlook`) with a clear security note: *"Jadwal connects via secure OAuth 2.0 and never requests or stores your calendar password."*
     - Confirming calls `getCalendarOAuthUrl(provider)` (`GET /api/schedules/me/calendar/oauth-url`) and redirects the browser to the provider's OAuth consent screen.
   - **OAuth Callback Return (`/schedule?code=...&state=...`)**:
     - When `MySchedulePage` detects `code` and `state` query parameters on return from the OAuth provider, it automatically calls `completeCalendarOAuth({ code, state })` (`POST /api/schedules/me/calendar/callback`), clears the OAuth query params via `setSearchParams({}, { replace: true })`, refreshes connection status, and displays a confirmation banner.
   - **Connected & Schedule Processed (`status.connected === true` and `!disabledReason`)**:
     - Shows `"Sync to Calendar"` primary/secondary action and a status trigger (`Connected: <email>`, `Last synced: <date>`, plus a `"Disconnect"` action).
     - Clicking `"Sync to Calendar"` calls `syncScheduleToCalendar(provider)` (`POST /api/schedules/me/calendar/sync`), showing an inline spinner (`<IconLoader />`) and displaying the result summary (number of recurring weekly course slot events synchronized in `Africa/Cairo` timezone for the teaching period).

#### Files to Create / Modify
1. **`src/features/schedule/types.ts`** *(modify)*:
   ```ts
   export type CalendarProvider = 'GOOGLE' | 'MICROSOFT'

   export interface CalendarConnectionStatus {
     connected: boolean
     provider: CalendarProvider | null
     connectedEmail: string | null
     lastSyncedAt: string | null
     lastSyncedTermId: string | null
   }

   export interface CalendarSyncResult {
     provider: CalendarProvider
     syncedEventsCount: number
     timezone: string
     teachingStart: string
     teachingEnd: string
     lastSyncedAt: string
   }
   ```
2. **`src/features/schedule/api.ts`** *(modify)*:
   - `fetchCalendarConnectionStatus(): Promise<CalendarConnectionStatus>` → `GET /schedules/me/calendar/status`
   - `fetchCalendarOAuthUrl(provider: CalendarProvider): Promise<{ authorizationUrl: string; provider: CalendarProvider }>` → `GET /schedules/me/calendar/oauth-url?provider=${provider}`
   - `completeCalendarOAuth(payload: { code: string; state: string }): Promise<CalendarConnectionStatus>` → `POST /schedules/me/calendar/callback`
   - `syncProcessedScheduleToCalendar(provider?: CalendarProvider): Promise<CalendarSyncResult>` → `POST /schedules/me/calendar/sync`
   - `disconnectCalendar(provider?: CalendarProvider): Promise<void>` → `DELETE /schedules/me/calendar/connection`
3. **`src/features/schedule/components/CalendarSyncDialog.tsx`** *(create)*:
   - Renders provider selection (`Google Calendar` / `Microsoft Outlook`), connected account details, last sync timestamp, `"Sync Now"` button, and `"Disconnect"` confirmation.
4. **`src/features/schedule/components/ScheduleExportActions.tsx`** *(modify)*:
   - Integrate calendar sync button (`<CalendarPlus className="size-4" /> Sync Calendar`) next to `Download PDF` and `Print`, respecting `disabledReason` via `<Tooltip>`.
5. **`src/features/schedule/index.ts` & `src/pages/MySchedulePage.tsx`** *(modify)*:
   - Handle OAuth callback query parameters (`code`, `state`, `error`) and pass connection state to `ScheduleExportActions`.

---

### 3.2 Requirements 117, 119, 120, 121 — Role-Targeted Notifications & Deadline Reminders UI

#### User Flow & UX Specification
1. **Typed Notification Metadata & Category Badges**:
   - Map every backend `NotificationType` (Reqs 117, 119, 120, 121) in `src/features/notifications/labels.ts` to:
     - A human-readable category badge (e.g., `"Group Swap"`, `"Schedule Review"`, `"Slot Change"`, `"Schedule Processed"`, `"Extra Hours"`, `"Financials"`, `"Graduation Plan"`, `"Exit Exam"`, `"Student Assigned"`, `"Mandatory Removal"`, `"Deadline Reminder"`).
     - A semantic badge tone:
       - `ADVISING_DEADLINE_REMINDER` or action-required coordinator items → `bg-pill-urgent text-pill-urgent-foreground`
       - Approvals / processed schedule / completed swaps / payments → `bg-passed text-passed-foreground`
       - Rejections / reopened schedule → `bg-failed text-failed-foreground`
       - Informational updates → `bg-pill text-foreground`
2. **Role-Aware Deep-Linking (`getNotificationTargetHref`)**:
   - Create `src/features/notifications/utils.ts` to compute the destination route from `(notification, user.role)`:
     - **Student (`Role.STUDENT`)**:
       - `SWAP_REQUEST_OPEN`, `SWAP_COMPLETED`, `ADVISING_SCHEDULE_READY_FOR_REVIEW`, `SLOT_CHANGE_DECIDED`, `SCHEDULE_PROCESSED`, `SCHEDULE_REOPENED` → `ROUTES.SCHEDULE` (`/schedule`)
       - `EXTRA_HOURS_DECIDED` → `ROUTES.EXTRA_HOURS` (`/extra-hours`)
       - `PAYMENT_COMPLETED`, `CHARGE_DEFERRED`, `REFUND_ISSUED` → `ROUTES.WALLET` (`/wallet`)
       - `GRADUATION_PLAN_DECIDED`, `EXIT_EXAM_DECIDED` → `ROUTES.STUDENT_HOME` (`/student`)
     - **Advisor (`Role.ADVISOR`)**:
       - `ADVISOR_STUDENT_ASSIGNED`, `SLOT_CHANGE_SUBMITTED`, `SLOT_CHANGE_WITHDRAWN` → `/advisor/advising/${notification.related.id}` (or `ROUTES.ADVISING_WORKSPACE` `/advisor/advising`)
       - `ADVISING_DEADLINE_REMINDER` → `ROUTES.ADVISING_WORKSPACE` (`/advisor/advising`)
     - **Coordinator (`Role.COORDINATOR`)**:
       - `MANDATORY_REMOVAL_ACTION_REQUIRED` → `ROUTES.COORDINATOR_REMOVAL_REQUESTS` (`/coordinator/removal-requests`)
       - `EXTRA_HOURS_ACTION_REQUIRED` → `ROUTES.EXTRA_HOURS` (`/extra-hours`)
       - `GRADUATION_PLAN_SUBMITTED`, `EXIT_EXAM_ACTION_REQUIRED`, `FINANCIAL_REVERSAL_ACTION_REQUIRED`, `ADVISING_DEADLINE_REMINDER` → `ROUTES.COORDINATOR_HOME` (`/coordinator`, Pending-Work Dashboard)
3. **Filtering & Unread Synchronization**:
   - Add a quick filter toggle (`All` vs `Unread only`) at the top of `NotificationsPage.tsx`.
   - Clicking `"View details"` (or clicking an unread notification row) marks it as read via `markNotificationRead(id)`, dispatches `window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))` so `UnreadBadge.tsx` in `AppShell.tsx` updates immediately, and navigates to the target route.

#### Files to Create / Modify
1. **`src/features/notifications/types.ts`** *(create)*:
   - Define `NotificationType`, `RelatedModel`, `NotificationItem`, and `NotificationsMeta` (extracting from `api.ts`).
2. **`src/features/notifications/labels.ts`** *(create)*:
   - Define `NOTIFICATION_TYPE_META: Record<string, { label: string; badgeClass: string }>`.
3. **`src/features/notifications/utils.ts`** *(create)*:
   - Define `getNotificationTargetHref(notification: NotificationItem, role: UserRole): string | null`.
4. **`src/features/notifications/components/NotificationRow.tsx`** *(create)*:
   - Extracted row component rendering unread indicator dot, category pill, title, timestamp, message body, `"View"` deep-link button, and `"Mark as read"` button.
5. **`src/features/notifications/index.ts`** *(create)* & **`src/pages/NotificationsPage.tsx`** *(modify)*:
   - Wire `NotificationRow`, `All` / `Unread` filter tabs, and pagination.

---

### 3.3 Requirement 118 — Two-Consecutive-Semester Probation Warning

#### User Flow & UX Specification
1. **Primary Delivery (Email)**:
   - As specified in Req 118, the warning is delivered as an email to the advising student's GUC email (`*@student.guc.edu.eg`) by the backend `probationWarning.service.js`.
2. **In-App Academic Standing Warning Callout**:
   - When an advising student (`StudentDashboardPage.tsx` or `AdvisingInfoCard.tsx`) or staff member (`StudentProfileCard.tsx` / `AdvisingWorkspacePage.tsx`) views a profile where `academicStanding === 'PROBATION'` and `consecutiveProbationSemesters >= 2`, display an `<Alert variant="error">` (or urgent warning banner):
     > **Academic Probation Warning (2nd Consecutive Semester):** Remaining on probation in the following semester may expose the student to termination from the university. A formal warning has been sent to the student's GUC email.

#### Files to Modify
1. **`src/features/students/types.ts` & `src/features/advising/types.ts`**:
   - Add optional `consecutiveProbationSemesters?: number` to `StudentProfile` / `StudentSummary`.
2. **`src/features/students/components/AdvisingInfoCard.tsx` & `src/pages/StudentDashboardPage.tsx`**:
   - Render the consecutive probation warning banner when `consecutiveProbationSemesters >= 2`.

---

### 3.4 Requirement 122 — Coordinator Pending-Work Dashboard

#### User Flow & UX Specification
1. **Route & Navigation Wiring**:
   - Route: `ROUTES.COORDINATOR_HOME` (`/coordinator`).
   - In `src/App.tsx`, route `/coordinator` to the new `<CoordinatorDashboardPage />` (protected by `<ProtectedRoute roles={['COORDINATOR']} />`), while `/advisor` and `/admin` continue using `<StaffDashboardPage />`.
   - In `src/lib/navigation.ts`, the Coordinator's primary sidebar item (`Dashboard` → `/coordinator`) opens this Pending-Work Dashboard.
2. **Read-Only System-Derived Statuses Banner / Note**:
   - Display a subtle subtitle/info note in `PageHeader`: *"Workflow statuses and blocking steps are system-derived from completed actions and cannot be manually overwritten."*
3. **Top-Level Grouping Switcher & Summary Cards**:
   The dashboard provides three structured grouping views above the detailed student worklist so the Coordinator can inspect pending work from every angle required by Req 122:
   - **View 1 — Grouped by Student Type (`GroupByStudentTypeSection.tsx`)**:
     - **Normal Students Card**: Total Normal students, Open Group Swaps (`SWAP_REQUEST_OPEN`), Completed Group Swaps (`SWAP_COMPLETED`), Assigned Standard Schedules (`SCHEDULE_ASSIGNED`), Withdrawn/Expired Swaps. Clicking any status pill filters the student worklist below to that exact `studentType` + `workflowStatus`.
     - **Advising Students Lifecycle Pipeline Card**: Displays counts across all required advising lifecycle buckets:
       1. *Draft* (`NOT_STARTED`, `DRAFT`, `REOPENED`)
       2. *Review* (`READY_FOR_STUDENT_REVIEW`)
       3. *Change-Request* (`CHANGE_REQUEST_PENDING`)
       4. *Approval* (`PENDING_APPROVAL`)
       5. *Settlement* (`AWAITING_PAYMENT_CHOICE`, `DEFERRED_TO_NEXT_INSTALLMENT`)
       6. *Processing* (`READY_TO_PROCESS`, `PROCESSED`)
       Clicking any bucket or status filters the worklist below.
   - **View 2 — Grouped by Request Type (`GroupByRequestTypeSection.tsx`)**:
     - Grid of actionable request cards for each category:
       - `Mandatory-Course Removal` (`MANDATORY_REMOVAL` — links to `/coordinator/removal-requests` or filters table)
       - `Extra Hours` (`EXTRA_HOURS` — links to `/extra-hours` or filters table)
       - `Slot-Change Requests` (`SLOT_CHANGE`)
       - `Normal Group Swaps` (`GROUP_SWAP`)
       - `Graduation Plans` (`GRADUATION_PLAN`)
       - `Exit-Exam Requests` (`EXIT_EXAM`)
       - `Financial Reversals` (`FINANCIAL_REVERSAL`)
     - Each card shows pending count, blocking party badge (`Coordinator`, `Advisor`, `Student`, `Finance`), and oldest pending request date.
   - **View 3 — Grouped by Advisor (`GroupByAdvisorSection.tsx`)**:
     - Table/grid of Advisors (plus an urgent `"Unassigned Advising Students"` row when `unassigned.totalAssignedStudents > 0`), showing:
       - Advisor Name & Email
       - Total Assigned Students
       - Open Schedules (`workflowStatus !== PROCESSED`)
       - Blocked by Advisor count
       - Pending Requests count
       - Quick `"Filter Worklist"` action that sets `advisorId` in the worklist filter bar.
4. **Student Pending-Work Table (`PendingWorkTable.tsx`)**:
   - Uses shared `ListPanel`, `SearchFilterBar`, `SelectField`, `DataTable`, and `Pagination`.
   - **Filters**:
     - Search (`q`: Student name, GUC ID, or email)
     - Student Type (`All`, `Normal`, `Advising`)
     - Workflow Status (all normal swap states + all advising states)
     - Blocking Party (`All`, `Coordinator`, `Advisor`, `Student`, `Finance`, `System`, `None`)
     - Request Type (`All`, `Mandatory Removal`, `Extra Hours`, `Slot Change`, `Group Swap`, `Graduation Plan`, `Exit Exam`, `Financial Reversal`)
     - Advisor (`All`, `Unassigned`, or specific Advisor)
   - **Columns**:
     1. **Student**: Full name, GUC ID, email, semester & cGPA subtext (links to `/coordinator/students/:studentId`).
     2. **Type**: `Normal` vs `Advising` badge.
     3. **Advisor**: Assigned Advisor name, or an urgent `"Unassigned"` pill (`bg-pill-urgent`) with a quick link to assign an advisor on the student detail page.
     4. **Workflow Status**: System-derived status pill (`Draft`, `Ready for Student Review`, `Change Request Pending`, `Pending Approval`, `Awaiting Payment Choice`, `Deferred to Next Installment`, `Ready to Process`, `Processed`, `Reopened`, `Swap Request Open`, `Swap Completed`, etc.).
     5. **Blocking Step**: Blocking party pill (`Blocked by: Coordinator / Advisor / Student / Finance / None`) + descriptive system-derived step text (`blockingStep.text`).
     6. **Requests Awaiting Action**: Badges for each pending request on that student (`Mandatory Removal`, `Extra Hours`, `Slot Change`, etc.).
     7. **Updated**: Formatted `statusUpdatedAt` date.

#### Files to Create / Modify
1. **`src/features/coordinator-dashboard/types.ts`** *(create)*:
   - Interfaces for `PendingWorkDashboardResponse`, `StudentTypeBreakdown`, `RequestTypeBreakdownItem`, `AdvisorBreakdownItem`, `PendingWorkStudentRow`, and `PendingWorkFilters`.
2. **`src/features/coordinator-dashboard/api.ts`** *(create)*:
   - `fetchPendingWorkDashboard(params: PendingWorkFilters): Promise<PaginatedResult<PendingWorkStudentRow, PendingWorkDashboardMeta>>` calling `apiRequestPage` on `/students/pending-work-dashboard`.
3. **`src/features/coordinator-dashboard/labels.ts`** *(create)*:
   - Human-readable labels and semantic badge classes for all `AdvisingWorkflowStatus`, `NormalScheduleStatus`, `BlockingParty`, and `PendingRequestType` values.
4. **`src/features/coordinator-dashboard/components/GroupByStudentTypeSection.tsx`** *(create)*
5. **`src/features/coordinator-dashboard/components/GroupByRequestTypeSection.tsx`** *(create)*
6. **`src/features/coordinator-dashboard/components/GroupByAdvisorSection.tsx`** *(create)*
7. **`src/features/coordinator-dashboard/components/PendingWorkTable.tsx`** *(create)*
8. **`src/features/coordinator-dashboard/index.ts`** *(create)* — Barrel exports.
9. **`src/pages/CoordinatorDashboardPage.tsx`** *(create)* — Composes `PageHeader`, grouping tabs/sections, filter bar, `PendingWorkTable`, and `Pagination`.
10. **`src/App.tsx`** *(modify)* — Render `<CoordinatorDashboardPage />` at `ROUTES.COORDINATOR_HOME` (`/coordinator`).

---

## 4. Complete Frontend File Inventory (Requirements 116–122)

| Requirement(s) | Action | File Path |
| :--- | :--- | :--- |
| **116** | Modify | `frontend/src/features/schedule/types.ts` |
| **116** | Modify | `frontend/src/features/schedule/api.ts` |
| **116** | Create | `frontend/src/features/schedule/components/CalendarSyncDialog.tsx` |
| **116** | Modify | `frontend/src/features/schedule/components/ScheduleExportActions.tsx` |
| **116** | Modify | `frontend/src/features/schedule/index.ts` |
| **116** | Modify | `frontend/src/pages/MySchedulePage.tsx` |
| **117, 119, 120, 121** | Create | `frontend/src/features/notifications/types.ts` |
| **117, 119, 120, 121** | Modify | `frontend/src/features/notifications/api.ts` |
| **117, 119, 120, 121** | Create | `frontend/src/features/notifications/labels.ts` |
| **117, 119, 120, 121** | Create | `frontend/src/features/notifications/utils.ts` |
| **117, 119, 120, 121** | Create | `frontend/src/features/notifications/components/NotificationRow.tsx` |
| **117, 119, 120, 121** | Create | `frontend/src/features/notifications/index.ts` |
| **117, 119, 120, 121** | Modify | `frontend/src/pages/NotificationsPage.tsx` |
| **118** | Modify | `frontend/src/features/students/types.ts` |
| **118** | Modify | `frontend/src/features/students/components/AdvisingInfoCard.tsx` |
| **122** | Create | `frontend/src/features/coordinator-dashboard/types.ts` |
| **122** | Create | `frontend/src/features/coordinator-dashboard/api.ts` |
| **122** | Create | `frontend/src/features/coordinator-dashboard/labels.ts` |
| **122** | Create | `frontend/src/features/coordinator-dashboard/components/GroupByStudentTypeSection.tsx` |
| **122** | Create | `frontend/src/features/coordinator-dashboard/components/GroupByRequestTypeSection.tsx` |
| **122** | Create | `frontend/src/features/coordinator-dashboard/components/GroupByAdvisorSection.tsx` |
| **122** | Create | `frontend/src/features/coordinator-dashboard/components/PendingWorkTable.tsx` |
| **122** | Create | `frontend/src/features/coordinator-dashboard/index.ts` |
| **122** | Create | `frontend/src/pages/CoordinatorDashboardPage.tsx` |
| **122** | Modify | `frontend/src/App.tsx` |

---

## 5. Quality Checks, Git Workflow & Definition of Done

### Verification Commands
Before opening a pull request, run all frontend static checks from `frontend/`:
- `npm run typecheck` (`tsc -b` — zero TypeScript or `verbatimModuleSyntax` errors)
- `npm run lint` (`eslint .` — zero warnings or errors)
- `npm run format:check` (`prettier --check .`)
- `npm run build` (verifies production Vite bundle compiles cleanly)

### Definition of Done Checklist
- [ ] All API requests use `apiRequest` or `apiRequestPage` from `@/lib/api`—no raw `fetch` calls in components or pages.
- [ ] All route paths reference `ROUTES` in `@/lib/routes`—no hardcoded path strings scattered across components.
- [ ] No raw backend enum strings (`SWAP_REQUEST_OPEN`, `READY_FOR_STUDENT_REVIEW`, `MANDATORY_REMOVAL_ACTION_REQUIRED`, etc.) appear in the UI; every enum value is mapped through `labels.ts`.
- [ ] Calendar sync never displays a password field and uses `<Tooltip>` + `aria-disabled` when a student's schedule is not yet processed.
- [ ] Marking notifications as read dispatches `NOTIFICATIONS_CHANGED` so `UnreadBadge` updates immediately.
- [ ] Coordinator Pending-Work Dashboard displays read-only system-derived statuses and blocking steps, with interactive groupings by Student Type, Request Type, and Advisor.
- [ ] Visual styling adheres to [`Jadwal-Brand-Guide.pdf`](./Jadwal-Brand-Guide.pdf) (`font-heading` for headings, `font-sans` for body/UI, semantic Earth palette tokens, verified across all 4 color themes).
