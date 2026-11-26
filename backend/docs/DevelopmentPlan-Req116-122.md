# Backend Development Plan — Requirements 116 to 122

This document defines how Requirements **116-122** (Calendar OAuth Synchronization, Role-Targeted Notifications, Consecutive Probation Warning Emails, Advising Deadline Reminders, and the Coordinator Pending-Work Dashboard) must be implemented in the backend (`backend/`).

It follows the rules and architecture established in:

- [`DevelopmentPlan.md`](./DevelopmentPlan.md) — Layered architecture, file creation order, and definition of done.
- [`server-conventions.md`](./server-conventions.md) — Naming, error handling, validation, environment variables, and response shapes.
- [`SchemaPlan.md`](./SchemaPlan.md) — Single source of truth for collections, embedded schemas, enums, and indexes.

---

## 1. Requirements Scope Summary

| Req #   | Depends On | Actor(s)                          | User Story                                                                                                                                                                                                                                                                     | Additional Notes & Constraints                                                                                                                                                                                                                                                                                                     |
| :------ | :--------- | :-------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **116** | `1`        | Normal Student / Advising Student | Connect my account to a supported third-party calendar using OAuth and synchronize my processed schedule                                                                                                                                                                       | Support at least one provider (e.g., Google Calendar or Microsoft Outlook Calendar). Never request or store the calendar password. Create recurring events for the teaching period using the university timezone (`Africa/Cairo`). Each event includes course code and name, slot type, time, room, and instructor when available. |
| **117** | `5`        | Normal Student / Advising Student | Receive notifications about open or completed group-based schedule swaps, advising schedule review and slot-change decisions, schedule processing or reopening, extra-hours decisions, payments, deferred charges, refunds, graduation-plan decisions, and exit-exam decisions | Only events relevant to the student's `studentType` (`NORMAL` vs `ADVISING`) and own requests are sent.                                                                                                                                                                                                                            |
| **118** | `53`       | Advising Student                  | Receive a warning email after remaining on probation for two consecutive semesters                                                                                                                                                                                             | Sent to the student's GUC email (`*@student.guc.edu.eg`) after the second consecutive probation semester. Warns that if the student does not leave probation in the following semester, the student may be exposed to termination from the university.                                                                             |
| **119** | `5`        | Advisor                           | Receive notifications when I am assigned an advising student or when an assigned student submits or withdraws a slot-change request                                                                                                                                            | Sent only to the active assigned `ADVISOR`.                                                                                                                                                                                                                                                                                        |
| **120** | `5`        | Coordinator                       | Receive notifications when a graduation plan is submitted or when an exit-exam, mandatory-course removal, extra-hours, or financial-reversal request requires action                                                                                                           | Sent to active `COORDINATOR` users when a request enters a coordinator-actionable state.                                                                                                                                                                                                                                           |
| **121** | `6`        | Advisor / Coordinator             | Receive reminders before the advising deadline for assigned schedules that remain open                                                                                                                                                                                         | Evaluated against `academicTerms.advisingDeadline` for `ADVISING` schedules not yet `PROCESSED`. Deduplicated per recipient/term/window.                                                                                                                                                                                           |
| **122** | `1`        | Coordinator                       | View a pending-work dashboard showing every student's workflow status, blocking step, and requests awaiting action, grouped by student type, request type, and Advisor                                                                                                         | Statuses are system-derived from completed actions (`blockingStep.js`) and cannot be manually overwritten by an Advisor. Includes open and completed normal-student group swaps and advising-student draft, review, change-request, approval, settlement, and processing states.                                                   |

---

## 2. Architecture & Layer Execution Order

Every feature in this plan follows the mandatory request flow and file creation order from `DevelopmentPlan.md`:

```text
Request → Route → Validator (Zod) → Auth / Role Middleware → Controller (asyncHandler) → Service → Model → MongoDB
```

### Mandatory Implementation Order

1. **`docs/SchemaPlan.md`** — Document any new enums, embedded sub-schemas, collection fields, or indexes first.
2. **`src/models/enums/index.js`** — Add/extend frozen `UPPER_SNAKE_CASE` enum objects and export their `*Values` arrays.
3. **`src/models/schemas/*.schema.js` & `src/models/*.model.js`** — Implement Mongoose sub-schemas and models matching `SchemaPlan.md` verbatim.
4. **`src/config/env.js` & `.env.example`** — Register and validate any new environment variables before referencing them in services.
5. **`src/validators/*.validator.js`** — Define Zod schemas (`body`, `params`, `query`) and wrap them with `validate(...)`.
6. **`src/services/*.service.js`** — Implement business logic, database queries, transactions, and external API calls; throw `AppError` on domain/validation failures.
7. **`src/controllers/*.controller.js`** — Thin HTTP adapters (`req` → service call → `res.status(...).json({ success: true, data, meta? })`) wrapped in `asyncHandler`.
8. **`src/routes/*.routes.js` & `src/routes/index.js`** — Wire middleware (`authenticate`, `requireRole`, validators) to controller methods using plural kebab-case paths.
9. **`tests/`** — Add unit and Supertest integration tests using `mongodb-memory-server` or Jest mocks (never hitting shared MongoDB Atlas).

---

## 3. Step 1 — Schema-First Updates (`SchemaPlan.md`, Enums, Schemas, Models)

Before writing any service or controller logic, update [`SchemaPlan.md`](./SchemaPlan.md) with the following additions:

### 3.1 Enum Additions (`src/models/enums/index.js`)

| Enum Name                          | Values                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Purpose                                                                                    |
| :--------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------- |
| `CalendarProvider`                 | `GOOGLE`, `MICROSOFT`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Supported OAuth third-party calendar providers (Req 116).                                  |
| `RelatedModel` _(extend existing)_ | `REQUEST`, `PAYMENT`, `SCHEDULE`, `SWAP_REQUEST`, `SLOT_CHANGE_REQUEST`, `EXTRA_HOURS_REQUEST`, `MANDATORY_REMOVAL_REQUEST`, `GRADUATION_PLAN`, `EXIT_EXAM_REQUEST`, `FINANCIAL_REVERSAL_REQUEST`, `USER`, `TERM`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Polymorphic `related.model` target on `notifications` (Reqs 117, 119, 120, 121).           |
| `NotificationType`                 | Student (`NORMAL`):<br>• `SWAP_REQUEST_OPEN`<br>• `SWAP_COMPLETED`<br><br>Student (`ADVISING`):<br>• `ADVISING_SCHEDULE_READY_FOR_REVIEW`<br>• `SLOT_CHANGE_DECIDED`<br>• `SCHEDULE_PROCESSED`<br>• `SCHEDULE_REOPENED`<br>• `EXTRA_HOURS_DECIDED`<br>• `PAYMENT_COMPLETED`<br>• `CHARGE_DEFERRED`<br>• `REFUND_ISSUED`<br>• `GRADUATION_PLAN_DECIDED`<br>• `EXIT_EXAM_DECIDED`<br><br>Advisor:<br>• `ADVISOR_STUDENT_ASSIGNED`<br>• `SLOT_CHANGE_SUBMITTED`<br>• `SLOT_CHANGE_WITHDRAWN`<br>• `ADVISING_DEADLINE_REMINDER`<br><br>Coordinator:<br>• `GRADUATION_PLAN_SUBMITTED`<br>• `EXIT_EXAM_ACTION_REQUIRED`<br>• `MANDATORY_REMOVAL_ACTION_REQUIRED`<br>• `EXTRA_HOURS_ACTION_REQUIRED`<br>• `FINANCIAL_REVERSAL_ACTION_REQUIRED`<br>• `ADVISING_DEADLINE_REMINDER` | Strongly typed `notifications.type` discriminator (Reqs 117, 119, 120, 121).               |
| `EmailTemplate`                    | `PROBATION_TERMINATION_WARNING`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Template identifier stored in `emailLogs.template` (Req 118).                              |
| `PendingRequestType`               | `MANDATORY_REMOVAL`, `EXTRA_HOURS`, `SLOT_CHANGE`, `GROUP_SWAP`, `GRADUATION_PLAN`, `EXIT_EXAM`, `FINANCIAL_REVERSAL`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Standardized request categories for Coordinator Pending-Work Dashboard grouping (Req 122). |

### 3.2 New Collection / Embedded Schemas

#### A. `calendarConnections` Collection (`src/models/CalendarConnection.model.js`) — Req 116

Stores OAuth credentials and synchronized event mappings per student. **Never stores calendar passwords.**

- **Collection name**: `"calendarConnections"`
- **Fields**:
  - `student`: `ObjectId -> users`, required, unique index `{ student: 1, provider: 1 }`
  - `provider`: `String`, enum `CalendarProviderValues` (`GOOGLE` | `MICROSOFT`), required
  - `connectedEmail`: `String`, trimmed, lowercase
  - `calendarId`: `String`, default `"primary"`
  - `accessToken`: `String`, required, `select: false`
  - `refreshToken`: `String`, `select: false`
  - `tokenExpiresAt`: `Date`
  - `scopes`: `[String]`, default `[]`
  - `lastSyncedTerm`: `ObjectId -> academicTerms`, default `null`
  - `lastSyncedAt`: `Date`, default `null`
  - `syncedEvents`: `[CalendarSyncedEvent]` (`_id: false`: `{ slotGroup: ObjectId -> slotGroups, externalEventId: String }`), default `[]`
  - `timestamps: true`

#### B. `StudentProfile` Probation Tracking (`src/models/schemas/studentProfile.schema.js`) — Req 118

Add optional tracking fields to `StudentProfile` (or derive alongside `emailLogs` idempotency):

- `consecutiveProbationSemesters`: `Number`, `min: 0`, default `0`
- `lastProbationEvaluatedTerm`: `ObjectId -> academicTerms`, default `null`
- `lastProbationWarningTerm`: `ObjectId -> academicTerms`, default `null`

#### C. `notifications` Deduplication Support (`src/models/Notification.model.js`) — Req 121

- Add optional `dedupeKey`: `String`, default `null`
- Add partial unique index: `{ dedupeKey: 1 }` with `{ unique: true, partialFilterExpression: { dedupeKey: { $type: "string" } } }` so scheduled/repeated deadline reminder jobs cannot insert duplicate reminders for the same `(recipient, term, reminderStage)`.

---

## 4. Detailed Feature Implementation Plans

---

### 4.1 Requirement 116 — Third-Party Calendar OAuth & Processed Schedule Synchronization

#### Business Rules & Constraints

1. **Actors**: `Role.STUDENT` (`StudentType.NORMAL` and `StudentType.ADVISING`).
2. **OAuth Only (No Passwords)**: The backend initiates an OAuth 2.0 Authorization Code flow with Google Calendar (`https://www.googleapis.com/auth/calendar.events`) or Microsoft Graph (`Calendars.ReadWrite`). No endpoint may ever accept or persist a user's calendar password.
3. **Processed Schedule Precondition**:
   - Synchronization is allowed **only** when the student's current-term schedule is in a processed/finalized state:
     - `NORMAL` student (`scheduleType === ScheduleType.STANDARD`): `normalStatus` is `NormalScheduleStatus.SCHEDULE_ASSIGNED` or `NormalScheduleStatus.SWAP_COMPLETED`.
     - `ADVISING` student (`scheduleType === ScheduleType.ADVISING`): `workflowStatus === AdvisingWorkflowStatus.PROCESSED`.
   - If no schedule exists or the schedule is not processed, throw `new AppError("Only a processed schedule can be synchronized to your calendar.", 409, "SCHEDULE_NOT_PROCESSED")`.
4. **Event Content & Recurrence**:
   - Timezone: `env.UNIVERSITY_TIMEZONE` (`"Africa/Cairo"`).
   - Recurrence range: From the first occurrence of the slot's `day` (`DayOfWeek`) on or after `term.teachingStart` through `term.teachingEnd` (`RRULE:FREQ=WEEKLY;UNTIL=<YYYYMMDDT235959Z>`).
   - Summary / Title: `"${course.code} — ${course.name} (${slotGroup.type})"`
   - Start & End Time: Constructed from `slotGroup.startTime` (`HH:mm`) and `slotGroup.endTime` (`HH:mm`) in `Africa/Cairo`.
   - Location: `slotGroup.room || "TBA"`
   - Description: Includes Course Code, Course Name, Slot Type (`LECTURE` / `TUTORIAL` / `LAB`), Group Code (`slotGroup.groupCode`), Room, and Instructor names (resolved from `CourseOffering.instructors -> Instructor.fullName` for the term and course when available).
5. **Idempotent Re-Sync**:
   - If the student previously synced events for the same `term`, delete or update the old `externalEventId`s stored in `calendarConnection.syncedEvents` before recording the new set so re-syncing after a group swap or reopened/re-processed schedule never duplicates calendar events.

#### Environment Variables (`src/config/env.js` & `.env.example`)

Add to `src/config/env.js` and `.env.example`:

- `UNIVERSITY_TIMEZONE` (default: `"Africa/Cairo"`)
- `GOOGLE_CALENDAR_CLIENT_ID`
- `GOOGLE_CALENDAR_CLIENT_SECRET`
- `GOOGLE_CALENDAR_REDIRECT_URI` (e.g., `http://localhost:5000/api/schedules/me/calendar/callback` or frontend callback route)
- `CALENDAR_OAUTH_STATE_SECRET` (falls back to `JWT_SECRET` for signing short-lived OAuth `state` tokens containing `{ studentId, provider, exp }`)

#### Files to Create / Modify

1. `docs/SchemaPlan.md` — Add `CalendarProvider` enum and `calendarConnections` collection spec.
2. `src/models/enums/index.js` — Export `CalendarProvider` and `CalendarProviderValues`.
3. `src/models/CalendarConnection.model.js` & `src/models/index.js` — Define and export `CalendarConnection`.
4. `src/validators/calendarSync.validator.js` — Zod schemas for `providerQuerySchema`, `oauthCallbackSchema`, and `syncScheduleSchema`.
5. `src/services/calendarSync.service.js`:
   - `getConnectionStatus(studentId)` — Returns connection metadata (`connected`, `provider`, `connectedEmail`, `lastSyncedAt`, `lastSyncedTerm`) without tokens.
   - `getAuthorizationUrl(studentId, provider)` — Builds Google/Microsoft OAuth 2.0 URL with signed JWT `state` (`10m` expiry, `access_type=offline`, `prompt=consent`).
   - `handleOAuthCallback({ code, state, studentId? })` — Verifies `state`, exchanges `code` for `accessToken` and `refreshToken`, fetches profile/calendar email, upserts `CalendarConnection`.
   - `disconnectCalendar(studentId, provider)` — Revokes token (best-effort) and deletes the `CalendarConnection` document.
   - `syncMyProcessedSchedule(studentId, provider)` — Validates processed schedule, refreshes expired OAuth access token if needed, resolves `Course`, `SlotGroup`, `AcademicTerm`, and `CourseOffering.instructors`, pushes recurring events, and updates `lastSyncedAt`, `lastSyncedTerm`, and `syncedEvents`.
6. `src/controllers/calendarSync.controller.js` — Thin `asyncHandler` controllers.
7. `src/routes/schedule.routes.js` — Mount under `/api/schedules/me/calendar/*`.

#### Endpoints

| Method   | Path                                    | Auth / Role                                 | Purpose                                                                                   |
| :------- | :-------------------------------------- | :------------------------------------------ | :---------------------------------------------------------------------------------------- |
| `GET`    | `/api/schedules/me/calendar/status`     | `authenticate`, `requireRole(Role.STUDENT)` | Return current student's calendar connection status and last sync metadata.               |
| `GET`    | `/api/schedules/me/calendar/oauth-url`  | `authenticate`, `requireRole(Role.STUDENT)` | Return `{ authorizationUrl, provider }` for initiating the OAuth redirect.                |
| `POST`   | `/api/schedules/me/calendar/callback`   | `authenticate`, `requireRole(Role.STUDENT)` | Exchange OAuth authorization `code` + `state` and store tokens in `calendarConnections`.  |
| `POST`   | `/api/schedules/me/calendar/sync`       | `authenticate`, `requireRole(Role.STUDENT)` | Synchronize the authenticated student's processed schedule into their connected calendar. |
| `DELETE` | `/api/schedules/me/calendar/connection` | `authenticate`, `requireRole(Role.STUDENT)` | Disconnect the student's third-party calendar account and remove stored tokens.           |

---

### 4.2 Requirements 117, 119, 120 — Role-Targeted Event Notifications

#### Business Rules & Constraints

1. **Strict Relevance & Ownership Filtering (Req 117)**:
   - A `NORMAL` student (`studentProfile.studentType === StudentType.NORMAL`) **only** receives notifications for:
     - Their own group-based schedule swap requests opening or completing (`SWAP_REQUEST_OPEN`, `SWAP_COMPLETED`).
   - An `ADVISING` student (`studentProfile.studentType === StudentType.ADVISING`) **only** receives notifications for their own:
     - Advising schedule ready for review (`ADVISING_SCHEDULE_READY_FOR_REVIEW`),
     - Slot-change decisions (`SLOT_CHANGE_DECIDED`),
     - Schedule processing (`SCHEDULE_PROCESSED`) or reopening (`SCHEDULE_REOPENED`),
     - Extra-hours decisions (`EXTRA_HOURS_DECIDED`),
     - Payments (`PAYMENT_COMPLETED`), deferred charges (`CHARGE_DEFERRED`), and refunds (`REFUND_ISSUED`),
     - Graduation-plan decisions (`GRADUATION_PLAN_DECIDED`),
     - Exit-exam decisions (`EXIT_EXAM_DECIDED`).
   - Before creating any student notification, `notification.service.js` verifies the recipient's `role === Role.STUDENT` and checks an explicit `ALLOWED_STUDENT_NOTIFICATION_TYPES[studentType]` map so an advising notification is never emitted to a normal student or vice versa.
2. **Advisor Notifications (Req 119)**:
   - Sent to the active assigned `ADVISOR` when:
     - A coordinator assigns an advising student to that advisor (`ADVISOR_STUDENT_ASSIGNED` in `student.service.js -> assignAdvisor`),
     - An assigned advising student submits a slot-change request (`SLOT_CHANGE_SUBMITTED`),
     - An assigned advising student withdraws a slot-change request (`SLOT_CHANGE_WITHDRAWN`).
3. **Coordinator Notifications (Req 120)**:
   - Sent to all active users with `role: Role.COORDINATOR`, `isActive: true`, `removedAt: null` when:
     - A graduation plan is submitted (`GRADUATION_PLAN_SUBMITTED`),
     - An exit-exam request requires coordinator action (`EXIT_EXAM_ACTION_REQUIRED`),
     - A mandatory-course removal request is created (`MANDATORY_REMOVAL_ACTION_REQUIRED` in `mandatoryRemoval.service.js -> createRemovalRequest`),
     - An extra-hours request is created (`EXTRA_HOURS_ACTION_REQUIRED` in `extraHours.service.js -> create`),
     - A financial-reversal request requires coordinator action (`FINANCIAL_REVERSAL_ACTION_REQUIRED`).

#### Producer Helper Functions in `src/services/notification.service.js`

Extend `src/services/notification.service.js` with reusable, transaction-aware producer helpers:

- `notifyStudent({ studentId, studentType?, type, title, message, related, dedupeKey?, session? })`
  - Verifies `NotificationType` belongs to the student's `studentType` (`NORMAL` vs `ADVISING`) before inserting into `Notification`.
- `notifyAdvisor({ advisorId, type, title, message, related, dedupeKey?, session? })`
  - Verifies the recipient is an active `ADVISOR` (`isActive: true`, `removedAt: null`).
- `notifyCoordinators({ type, title, message, related, dedupeKeyPrefix?, session? })`
  - Finds all active `COORDINATOR` users (`{ role: Role.COORDINATOR, isActive: true, removedAt: null }`) and inserts one `Notification` per coordinator.

#### Integration Hook Matrix Across Existing & Upcoming Services

| Service File                                                       | Function / Transition                                                       | Notification Emitted                                                                                                   | Req #    |
| :----------------------------------------------------------------- | :-------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :------- |
| `src/services/advisingLifecycle.service.js`                        | `transitionSchedule` → `READY_FOR_STUDENT_REVIEW`                           | `notifyStudent` (`ADVISING_SCHEDULE_READY_FOR_REVIEW`)                                                                 | 117      |
| `src/services/advisingLifecycle.service.js`                        | `transitionSchedule` → `DEFERRED_TO_NEXT_INSTALLMENT`                       | `notifyStudent` (`CHARGE_DEFERRED`)                                                                                    | 117      |
| `src/services/advisingLifecycle.service.js`                        | `transitionSchedule` → `READY_TO_PROCESS` (when `financialStatus === PAID`) | `notifyStudent` (`PAYMENT_COMPLETED`)                                                                                  | 117      |
| `src/services/advisingLifecycle.service.js`                        | `transitionSchedule` → `PROCESSED`                                          | `notifyStudent` (`SCHEDULE_PROCESSED`)                                                                                 | 117      |
| `src/services/advisingLifecycle.service.js`                        | `transitionSchedule` → `REOPENED`                                           | `notifyStudent` (`SCHEDULE_REOPENED`)                                                                                  | 117      |
| `src/services/extraHours.service.js`                               | `create`                                                                    | `notifyCoordinators` (`EXTRA_HOURS_ACTION_REQUIRED`)                                                                   | 120      |
| `src/services/extraHours.service.js`                               | `decide` (`APPROVED` / `REJECTED`)                                          | `notifyStudent` (`EXTRA_HOURS_DECIDED`)                                                                                | 117      |
| `src/services/mandatoryRemoval.service.js`                         | `createRemovalRequest`                                                      | `notifyCoordinators` (`MANDATORY_REMOVAL_ACTION_REQUIRED`)                                                             | 120      |
| `src/services/student.service.js`                                  | `assignAdvisor`                                                             | `notifyAdvisor` (`ADVISOR_STUDENT_ASSIGNED`)                                                                           | 119      |
| Group Swap Service _(or hook in `schedule.service.js`)_            | Open swap / Complete swap                                                   | `notifyStudent` (`SWAP_REQUEST_OPEN` / `SWAP_COMPLETED` for `NORMAL` students)                                         | 117      |
| Slot-Change Service                                                | Student submits / withdraws; Advisor decides                                | `notifyAdvisor` (`SLOT_CHANGE_SUBMITTED` / `SLOT_CHANGE_WITHDRAWN`); `notifyStudent` (`SLOT_CHANGE_DECIDED`)           | 117, 119 |
| Graduation Plan / Exit Exam / Refund / Financial Reversal Services | Submit / Require action / Decide / Refund                                   | `notifyCoordinators` (Req 120) and `notifyStudent` (Req 117) via exported domain emitters in `notification.service.js` | 117, 120 |

> **Convention Note**: Export dedicated domain emitter functions from `src/services/notification.service.js` (e.g., `emitSwapNotification`, `emitSlotChangeNotification`, `emitGraduationPlanNotification`, `emitExitExamNotification`, `emitFinancialReversalNotification`, `emitRefundNotification`) so any feature branch implementing or extending those workflows calls a single standardized contract.

---

### 4.3 Requirement 118 — Consecutive Probation Warning Email

#### Business Rules & Constraints

1. **Target Actor**: Active `ADVISING` students (`role === Role.STUDENT`, `studentProfile.studentType === StudentType.ADVISING`).
2. **Trigger Condition**:
   - The student remains on academic probation (`studentProfile.academicStanding === AcademicStanding.PROBATION`) for **two consecutive semesters** (e.g., after semester GPA / academic standing evaluation at the close of a second consecutive probation term, or when `consecutiveProbationSemesters >= 2`).
   - Consecutive probation can be determined via:
     1. Checking the two most recent chronological `AcademicTerm` records in which the student had finalized `CourseEnrollment` records and evaluating term/cumulative standing, **and/or**
     2. Incrementing `studentProfile.consecutiveProbationSemesters` when a term's standing is evaluated as `PROBATION` (and resetting it to `0` when `GOOD_ACADEMIC_STANDING`).
3. **Email Recipient & Content**:
   - Sent to the student's GUC email (`user.email`, validated as `*@student.guc.edu.eg`) using `sendMail` from `src/services/email.service.js`.
   - **Subject**: `"Academic Probation Warning — Second Consecutive Semester"`
   - **Body (`text` and `html`)**: Explicitly states the student's full name, GUC ID, and current academic term, and warns:
     > _"You have remained on academic probation for two consecutive semesters. Please be advised that if you do not leave academic probation in the following semester, you may be exposed to termination from the university."_
4. **Audit Logging & Idempotency**:
   - Logged in `emailLogs` (`EmailLog.model.js`) with:
     - `template: EmailTemplate.PROBATION_TERMINATION_WARNING` (`"PROBATION_TERMINATION_WARNING"`)
     - `relatedEntityType: "academicTerms"`
     - `relatedEntityId: term._id`
   - Before sending, check `EmailLog.exists({ to: student.email, template: EmailTemplate.PROBATION_TERMINATION_WARNING, relatedEntityId: term._id, status: EmailStatus.SENT })` (and `studentProfile.lastProbationWarningTerm`). If already sent for that term, skip sending so repeated runs are 100% idempotent.

#### Files to Create / Modify

1. `docs/SchemaPlan.md` & `src/models/schemas/studentProfile.schema.js` — Add `consecutiveProbationSemesters`, `lastProbationEvaluatedTerm`, and `lastProbationWarningTerm`.
2. `src/models/enums/index.js` — Add `EmailTemplate.PROBATION_TERMINATION_WARNING`.
3. `src/services/probationWarning.service.js`:
   - `evaluateStudentProbationForTerm(studentId, termId)` — Evaluates/updates consecutive probation count for a single advising student and sends the warning email if they reached 2 consecutive probation semesters.
   - `sendConsecutiveProbationWarningsForTerm(termId?)` — Batch-evaluates all active `ADVISING` students for the target/current `AcademicTerm` and returns `{ evaluatedCount, eligibleCount, sentCount, skippedAlreadySentCount, failedCount }`.
4. `src/validators/probationWarning.validator.js` — Optional `termId` (`objectIdSchema`) in request body.
5. `src/controllers/probationWarning.controller.js` & `src/routes/student.routes.js` (or `src/routes/advisingStudents.routes.js`):
   - Expose `POST /api/students/probation-warnings/run` protected by `authenticate` and `requireRole(Role.COORDINATOR, Role.ADMINISTRATOR)` so coordinators/administrators or scheduled jobs can trigger evaluation on term finalization.

---

### 4.4 Requirement 121 — Advising Deadline Reminders for Open Schedules

#### Business Rules & Constraints

1. **Target Actors**: `Role.ADVISOR` and `Role.COORDINATOR`.
2. **Precondition**:
   - Resolve the current active `AcademicTerm` (`isCurrent: true`).
   - Verify `term.advisingDeadline` is in the future (`now < term.advisingDeadline`) and within the configured reminder window (e.g., `ADVISING_REMINDER_DAYS_BEFORE`, default `3` days before `advisingDeadline`, or on-demand when triggered by a coordinator/cron within the advising period).
3. **Open Schedule Definition**:
   - An active `ADVISING` student's schedule is considered **open** if:
     - No `Schedule` document exists for `(student._id, term._id)` (`NOT_STARTED`), **or**
     - The `Schedule` document has `workflowStatus !== AdvisingWorkflowStatus.PROCESSED` (i.e., `DRAFT`, `READY_FOR_STUDENT_REVIEW`, `CHANGE_REQUEST_PENDING`, `PENDING_APPROVAL`, `AWAITING_PAYMENT_CHOICE`, `DEFERRED_TO_NEXT_INSTALLMENT`, `READY_TO_PROCESS`, or `REOPENED`).
4. **Recipient Routing & Deduplication**:
   - **Advisors**: Each active `ADVISOR` with one or more assigned advising students whose current-term schedules remain open receives a consolidated reminder notification (`type: NotificationType.ADVISING_DEADLINE_REMINDER`, `related: { model: RelatedModel.TERM, id: term._id }`) listing the count of their open assigned schedules and time remaining until `term.advisingDeadline`.
   - **Coordinators**: Each active `COORDINATOR` receives a reminder notification summarizing total open advising schedules across the term (including unassigned advising students and schedules awaiting coordinator approval/processing).
   - **Deduplication**: Use `dedupeKey: "ADVISING_DEADLINE_REMINDER:${recipientId}:${term._id}:${YYYY-MM-DD}"` so running the reminder job multiple times on the same day never creates duplicate notifications.

#### Files to Create / Modify

1. `src/config/env.js` & `.env.example` — Add `ADVISING_REMINDER_DAYS_BEFORE` (default `3`).
2. `src/services/advisingReminder.service.js`:
   - `sendOpenScheduleDeadlineReminders({ termId?, forceWindow? })` — Queries open advising schedules, groups by `assignedAdvisor`, creates deduplicated `Notification` documents for affected Advisors and Coordinators, and returns summary counts.
3. `src/controllers/advisingReminder.controller.js` & `src/routes/advisingStudents.routes.js`:
   - `POST /api/advising-students/deadline-reminders/run` protected by `authenticate`, `requireRole(Role.COORDINATOR, Role.ADMINISTRATOR)`.

---

### 4.5 Requirement 122 — Coordinator Pending-Work Dashboard

#### Business Rules & Constraints

1. **Target Actor**: `Role.COORDINATOR` only (`authenticate`, `requireRole(Role.COORDINATOR)`).
2. **Read-Only System-Derived Statuses**:
   - Every student's `workflowStatus` and `blockingStep` (`{ by, text }`) **must** be computed server-side from completed system actions using `src/utils/blockingStep.js` and `Schedule` state—no endpoint allows an Advisor to manually overwrite `workflowStatus` or `blockingStep`.
   - Extend `src/utils/blockingStep.js` with `deriveNormalBlockingStep(normalStatus)` so `NORMAL` students also have a deterministic system-derived status and blocking step:
     - `NO_SCHEDULE` → `{ by: BlockingParty.SYSTEM, text: "Awaiting standard schedule assignment" }`
     - `SCHEDULE_ASSIGNED` → `{ by: BlockingParty.NONE, text: "Standard schedule assigned" }`
     - `SWAP_REQUEST_OPEN` → `{ by: BlockingParty.STUDENT, text: "Open group swap request awaiting match or completion" }`
     - `SWAP_COMPLETED` → `{ by: BlockingParty.NONE, text: "Group swap completed; schedule finalized" }`
     - `SWAP_WITHDRAWN` → `{ by: BlockingParty.NONE, text: "Group swap withdrawn; original schedule active" }`
     - `SWAP_EXPIRED` → `{ by: BlockingParty.NONE, text: "Group swap expired; original schedule active" }`
3. **Comprehensive State Coverage**:
   - **Normal Students (`StudentType.NORMAL`)**: Includes open (`SWAP_REQUEST_OPEN`) and completed (`SWAP_COMPLETED`) group swaps alongside `SCHEDULE_ASSIGNED`, `SWAP_WITHDRAWN`, `SWAP_EXPIRED`, and `NO_SCHEDULE`.
   - **Advising Students (`StudentType.ADVISING`)**: Includes all advising lifecycle states grouped logically into:
     - _Draft_: `NOT_STARTED`, `DRAFT`, `REOPENED`
     - _Review_: `READY_FOR_STUDENT_REVIEW`
     - _Change-Request_: `CHANGE_REQUEST_PENDING`
     - _Approval_: `PENDING_APPROVAL`
     - _Settlement_: `AWAITING_PAYMENT_CHOICE`, `DEFERRED_TO_NEXT_INSTALLMENT`
     - _Processing_: `READY_TO_PROCESS`, `PROCESSED`
4. **Required Dashboard Groupings**:
   The dashboard response must provide three top-level aggregations plus a filterable, paginated student worklist:
   1. **`byStudentType`**:
      - `NORMAL`: total students, counts per `normalStatus` (explicitly highlighting `SWAP_REQUEST_OPEN` and `SWAP_COMPLETED`), and count of students with pending requests.
      - `ADVISING`: total students, counts per `workflowStatus` and lifecycle stage (`draft`, `review`, `changeRequest`, `approval`, `settlement`, `processing`), and count of students blocked by `ADVISOR`, `STUDENT`, `COORDINATOR`, `FINANCE`, or `NONE`.
   2. **`byRequestType`**:
      - Breakdown of requests awaiting action across all request categories (`MANDATORY_REMOVAL`, `EXTRA_HOURS`, `SLOT_CHANGE`, `GROUP_SWAP`, `GRADUATION_PLAN`, `EXIT_EXAM`, `FINANCIAL_REVERSAL`), including count of pending items, blocking party, and oldest pending timestamp.
   3. **`byAdvisor`**:
      - One bucket per assigned Advisor (`advisorId`, `fullName`, `email`, `isRemoved`) plus an `UNASSIGNED` bucket for advising students with no active advisor (`assignedAdvisor === null` or removed advisor), showing:
        - `totalAssignedStudents`,
        - `openSchedulesCount` (`workflowStatus !== PROCESSED`),
        - `processedSchedulesCount`,
        - `blockedByAdvisorCount`,
        - `pendingRequestsCount`,
        - `statusBreakdown` (counts by `workflowStatus`).
   4. **`students` (Paginated & Filterable Rows)**:
      - Each row contains:
        - `studentId`, `gucId`, `fullName`, `email`, `studentType`, `currentSemester`, `cGPA`, `academicStanding`
        - `advisor`: `{ id, fullName, email } | null`
        - `workflowStage`: `"NORMAL_SWAP" | "DRAFT" | "REVIEW" | "CHANGE_REQUEST" | "APPROVAL" | "SETTLEMENT" | "PROCESSING"`
        - `workflowStatus`: system-derived status (`AdvisingWorkflowStatus`, `"NOT_STARTED"`, or `NormalScheduleStatus`)
        - `financialStatus`: `FinancialStatus | null`
        - `blockingStep`: `{ by: BlockingParty, text: string }`
        - `pendingRequests`: `Array<{ type: PendingRequestType, id: string, status: string, createdAt: Date }>`
        - `statusUpdatedAt`: `Date | null`

#### Files to Create / Modify

1. `src/utils/blockingStep.js` — Add `deriveNormalBlockingStep(scheduleDoc)` and `deriveAdvisingLifecycleBucket(workflowStatus)`.
2. `src/utils/pendingRequests.js` — Extend `getPendingRequestsByStudentIds(studentIds, termId)` to return both summary `PendingRequestType[]` badges and detailed `{ type, id, status, createdAt }[]` items per student, plus overall `countsByRequestType`.
3. `src/validators/coordinatorDashboard.validator.js` — Validate query parameters:
   - `studentType`: optional `NORMAL | ADVISING`
   - `workflowStatus`: optional string
   - `blockingBy`: optional `BlockingParty` (`ADVISOR | STUDENT | COORDINATOR | FINANCE | SYSTEM | NONE`)
   - `requestType`: optional `PendingRequestType`
   - `advisorId`: optional `ObjectId` or `"UNASSIGNED"`
   - `onlyPendingWork`: optional boolean (`"true"` / `"false"`)
   - `q`: optional search string (matches `fullName`, `gucId`, `email`)
   - `sortBy`: `"statusUpdatedAt" | "fullName" | "gucId"` (default `"statusUpdatedAt"`)
   - `sortOrder`: `"asc" | "desc"` (default `"desc"`)
   - `page`: integer `>= 1` (default `1`)
   - `limit`: integer `1..100` (default `20`)
4. `src/services/coordinatorDashboard.service.js` — Implement `getPendingWorkDashboard(query)` returning `{ term, summary: { byStudentType, byRequestType, byAdvisor }, items, meta }`.
5. `src/controllers/coordinatorDashboard.controller.js` — Wrap `getPendingWorkDashboard` in `asyncHandler` and return `{ success: true, data: { term, summary, items }, meta }`.
6. `src/routes/student.routes.js` (or `src/routes/coordinatorDashboard.routes.js` mounted in `src/routes/index.js`):
   - Expose `GET /api/students/pending-work-dashboard` protected by `authenticate` and `requireRole(Role.COORDINATOR)`.

---

## 5. Complete API Endpoint Summary (Requirements 116-122)

| Req #                  | Method   | Endpoint Path                                          | Roles Allowed                                        | Validator                        | Controller → Service                                                                                                    |
| :--------------------- | :------- | :----------------------------------------------------- | :--------------------------------------------------- | :------------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| **116**                | `GET`    | `/api/schedules/me/calendar/status`                    | `STUDENT`                                            | `calendarSync.validator`         | `calendarSync.controller.getStatus` → `calendarSync.service.getConnectionStatus`                                        |
| **116**                | `GET`    | `/api/schedules/me/calendar/oauth-url`                 | `STUDENT`                                            | `calendarSync.validator`         | `calendarSync.controller.getOAuthUrl` → `calendarSync.service.getAuthorizationUrl`                                      |
| **116**                | `POST`   | `/api/schedules/me/calendar/callback`                  | `STUDENT`                                            | `calendarSync.validator`         | `calendarSync.controller.handleCallback` → `calendarSync.service.handleOAuthCallback`                                   |
| **116**                | `POST`   | `/api/schedules/me/calendar/sync`                      | `STUDENT`                                            | `calendarSync.validator`         | `calendarSync.controller.syncSchedule` → `calendarSync.service.syncMyProcessedSchedule`                                 |
| **116**                | `DELETE` | `/api/schedules/me/calendar/connection`                | `STUDENT`                                            | `calendarSync.validator`         | `calendarSync.controller.disconnect` → `calendarSync.service.disconnectCalendar`                                        |
| **117, 119, 120, 121** | `GET`    | `/api/notifications` _(existing)_                      | `STUDENT`, `ADVISOR`, `COORDINATOR`, `ADMINISTRATOR` | `notification.validator`         | `notification.controller.listMyNotifications` → `notification.service.listNotifications`                                |
| **117, 119, 120, 121** | `PATCH`  | `/api/notifications/read-all` _(existing)_             | All authenticated                                    | —                                | `notification.controller.markAllAsRead` → `notification.service.markAllNotificationsAsRead`                             |
| **117, 119, 120, 121** | `PATCH`  | `/api/notifications/:notificationId/read` _(existing)_ | All authenticated                                    | `notification.validator`         | `notification.controller.markOneAsRead` → `notification.service.markNotificationAsRead`                                 |
| **118**                | `POST`   | `/api/students/probation-warnings/run`                 | `COORDINATOR`, `ADMINISTRATOR`                       | `probationWarning.validator`     | `probationWarning.controller.runProbationWarnings` → `probationWarning.service.sendConsecutiveProbationWarningsForTerm` |
| **121**                | `POST`   | `/api/advising-students/deadline-reminders/run`        | `COORDINATOR`, `ADMINISTRATOR`                       | `advisingReminder.validator`     | `advisingReminder.controller.runDeadlineReminders` → `advisingReminder.service.sendOpenScheduleDeadlineReminders`       |
| **122**                | `GET`    | `/api/students/pending-work-dashboard`                 | `COORDINATOR`                                        | `coordinatorDashboard.validator` | `coordinatorDashboard.controller.getDashboard` → `coordinatorDashboard.service.getPendingWorkDashboard`                 |

---

## 6. Testing Plan (`tests/`)

All tests run under Jest + Supertest (`npm test`) using `mongodb-memory-server` or mocked Mongoose/external clients—never connecting to shared MongoDB Atlas.

| Test File                            | Requirement(s)    | Key Scenarios to Cover                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :----------------------------------- | :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tests/calendarSync.test.js`         | **116**           | • Rejects unauthenticated or non-student users (`401`/`403`).<br>• Generates OAuth URL without accepting or storing a calendar password.<br>• Stores encrypted/select-false tokens on callback.<br>• Rejects sync (`409 SCHEDULE_NOT_PROCESSED`) when advising schedule is `DRAFT`/`PENDING_APPROVAL` or when no schedule exists.<br>• Creates recurring weekly events between `teachingStart` and `teachingEnd` in `Africa/Cairo` timezone including course code, name, slot type, time, room, and instructor.<br>• Replaces prior synced events idempotently on re-sync.                                                                                                                                                                              |
| `tests/notificationTriggers.test.js` | **117, 119, 120** | • Normal students receive `SWAP_REQUEST_OPEN` / `SWAP_COMPLETED` for their own swaps and **never** receive advising notifications.<br>• Advising students receive notifications for their own schedule review, slot-change decisions, processing, reopening, extra-hours decisions, payments, deferred charges, refunds, graduation-plan decisions, and exit-exam decisions—never for another student's requests.<br>• Advisors receive notifications on `assignAdvisor` and when an assigned student submits or withdraws a slot-change request.<br>• All active Coordinators receive notifications when graduation plans, exit-exam requests, mandatory-course removal requests, extra-hours requests, or financial-reversal requests require action. |
| `tests/probationWarning.test.js`     | **118**           | • Sends warning email to GUC email (`*@student.guc.edu.eg`) only after an `ADVISING` student remains on `PROBATION` for 2 consecutive semesters.<br>• Does not send to `NORMAL` students or students on probation for only 1 semester.<br>• Records `EmailLog` with `template: "PROBATION_TERMINATION_WARNING"` and is idempotent on re-run for the same term.                                                                                                                                                                                                                                                                                                                                                                                          |
| `tests/advisingReminder.test.js`     | **121**           | • Creates deadline reminder notifications for Advisors and Coordinators who have assigned/open advising schedules (`workflowStatus !== PROCESSED`) before `advisingDeadline`.<br>• Skips students whose schedule is already `PROCESSED`.<br>• Deduplicates reminders via `dedupeKey` when executed twice in the same window.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `tests/coordinatorDashboard.test.js` | **122**           | • Enforces `requireRole(Role.COORDINATOR)` (`403` for students and advisors).<br>• Computes `byStudentType` (including open/completed normal swaps and all advising states: draft, review, change-request, approval, settlement, processing), `byRequestType`, and `byAdvisor` (including `UNASSIGNED`).<br>• Verifies `workflowStatus` and `blockingStep` are strictly derived from system state.<br>• Supports filtering by `studentType`, `workflowStatus`, `blockingBy`, `requestType`, `advisorId`, and search query `q` with pagination `meta`.                                                                                                                                                                                                   |

---

## 7. Git Workflow & Definition of Done

### Branch & Commit Conventions

- **Branches**:
  - `sprint-<n>/calendar-oauth-sync` (Req 116)
  - `sprint-<n>/role-notifications-and-reminders` (Reqs 117, 119, 120, 121)
  - `sprint-<n>/probation-warning-email` (Req 118)
  - `sprint-<n>/coordinator-pending-work-dashboard` (Req 122)
- **Commits**: Conventional Commits (`feat(schedule): add google calendar oauth and processed schedule sync`, `feat(notifications): emit role-scoped workflow notifications`, `feat(students): add consecutive probation warning email service`, `feat(dashboard): add coordinator pending-work dashboard endpoint`).

### Definition of Done Checklist

- [ ] `docs/SchemaPlan.md` updated first with all new enums (`CalendarProvider`, `NotificationType`, `EmailTemplate`, `PendingRequestType`), `calendarConnections` collection, `studentProfile` probation fields, and `notifications.dedupeKey` index.
- [ ] All enums imported from `src/models/enums/index.js`—zero magic role/status strings in routes, controllers, or services.
- [ ] All new environment variables validated in `src/config/env.js` and documented in `.env.example`.
- [ ] Every route has a Zod validator in `src/validators/` and uses `authenticate` + `requireRole(...)`.
- [ ] Every controller is wrapped in `asyncHandler`, returns `{ success: true, data, meta? }`, and contains no direct Mongoose queries.
- [ ] Ownership and role relevance are enforced server-side using `req.user._id` and `studentProfile.studentType`.
- [ ] `npm run lint` and `npm test` pass with zero errors.
