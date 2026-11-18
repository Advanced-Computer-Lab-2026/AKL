# Student request history and withdrawals — Requirements 39, 41, 42

## Scope and architecture

This change implements only swap withdrawal (39), slot-change history (41), and
pending slot-change withdrawal (42). Slot-change submission (40) already existed
in this workspace and has not been implemented or extended by this change.

The application uses React 19, TypeScript, React Router, and Tailwind in
`frontend/`, and Express with Mongoose/MongoDB in `backend/`. JWT authentication
re-reads the active user for every API call. Route middleware enforces roles;
request services additionally enforce NORMAL/ADVISING student types and ownership.
MongoDB transactions use snapshot reads and majority writes through the existing
transaction utility. MongoDB must support transactions (replica set or Atlas).

Existing `ScheduleSwapRequest` and `SlotChangeRequest` models, their status enums,
timestamps, and indexes are reused. No collections, schema fields, migrations,
or API routes are added.

## Existing APIs reused

| Method and path (relative to `/api`) | Purpose |
| --- | --- |
| POST `/schedules/me/swap-requests/:requestId/withdraw` | NORMAL student withdraws an owned OPEN request |
| GET `/schedules/me/change-requests` | ADVISING student's own request history |
| POST `/schedules/me/change-requests/:requestId/withdraw` | ADVISING student withdraws an owned PENDING request |

Mutation IDs are checked by the existing Zod route validator. Missing/foreign
requests return 404; invalid status transitions return 409; unauthenticated and
forbidden callers return 401/403. Ownership comes from `req.user`, not client
student IDs. Terminal statuses cannot be withdrawn again. Transactions serialize
competing withdrawals and roll back the request if a required schedule update fails.

Slot-change history remains available without a current term or schedule. Its
existing response returns populated course and slot details, `createdAt`, status,
preference note, response, and replacement slot. When no term is available,
`advisingDeadline` is null and `canRequest` is false.

Pending slot-change withdrawal updates the request even if its historical schedule
has changed or disappeared. It restores READY_FOR_STUDENT_REVIEW only when the
owned ADVISING schedule is still CHANGE_REQUEST_PENDING and unprocessed. A
processed or otherwise progressed schedule is never reverted.

## Frontend

- Normal students use **Switch groups → My swap requests**.
- Advising students use **My Schedule → Slot change requests**, including when
  they no longer have a current schedule.
- The existing ConfirmDialog, Button, SectionCard, StatusPill, IconLoader, Alert,
  and toast conventions are reused. No UI framework was added.
- Withdrawal requires confirmation, disables repeated submissions, shows success
  or error toasts, and refreshes the existing data resources without a page reload.
- History cards show course code/name, component, original slot, submission date,
  optional preference and response, status badge, and approved replacement.
- Only pending slot-change records and open swaps expose withdrawal controls.
- **Refresh requests** fetches the latest staff decisions. Loading, empty, failed
  loading/retry, and deleted course/slot states are handled.

## Files created

- `frontend/src/features/schedule/components/WithdrawScheduleRequestButton.tsx`
- `frontend/src/features/schedule/components/SlotChangeRequestCard.tsx`
- `frontend/vitest.config.ts`
- `frontend/tests/setup.ts`
- `frontend/tests/requestFixtures.ts`
- `frontend/tests/withdrawScheduleRequest.test.tsx`
- `frontend/tests/scheduleRequestHistory.test.tsx`
- `backend/docs/student-request-history-withdrawals.md` (this file)

## Files modified

- `backend/src/services/slotChangeRequest.service.js`
- `backend/tests/schedulingRequests.integration.cjs`
- `frontend/src/features/schedule/api.ts`
- `frontend/src/features/schedule/types.ts`
- `frontend/src/features/schedule/index.ts`
- `frontend/src/features/schedule/components/SwapRequestsPanel.tsx`
- `frontend/src/features/schedule/components/SlotChangeRequestsPanel.tsx`
- `frontend/src/pages/MySchedulePage.tsx`
- `frontend/package.json`
- `frontend/package-lock.json`

Other staged and unstaged workspace changes predate this task and were preserved.

## Verification

Run the existing backend suites and new frontend tests:

```powershell
npm.cmd test
npm.cmd --prefix backend run test:extra-hours
npm.cmd --prefix backend run test:graduation-plans
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run typecheck
```

The scheduling suite now includes 22 new integration tests for 39/41/42, using
directly seeded slot-change records rather than the Req 40 submission workflow.
They cover each requested ownership/status case, authentication and IDs, history
privacy and details, latest responses, empty/no-current-term history, duplicate
concurrent withdrawals, and rollback. All existing scheduling tests are retained.

Frontend tests use Vitest, Testing Library, and jsdom (development dependencies
only), exercising the actual components and API wrapper with mocked HTTP responses.
They cover both confirmation/cancel flows, success/error notifications, duplicate
clicks, stale-state rejection, all four status badges, request details and responses,
replacement slots, loading/error/retry/empty states, historical missing references,
and list refresh after withdrawal. The unrelated Calendar export UI is stubbed in
the My Schedule history test.

The Vite development server was started on `127.0.0.1:5178` and the student schedule
route returned HTTP 200. Backend integration tests run the real Express application
over HTTP against isolated MongoDB replica sets, not the application database.

Fresh results on 18 November 2026:

| Check | Result |
| --- | --- |
| Existing Jest suite | 44 suites, 806 passed; 12 existing TODOs |
| Scheduling integration | 55 passed (22 new for 39/41/42) |
| Extra-hours integration | 30 passed |
| Graduation-plan integration | 47 passed |
| Frontend interaction tests | 2 files, 15 passed |
| Frontend build, lint, typecheck | All passed |

Total: **953 passing tests**, plus 12 existing TODOs.

The production build retains its existing large-chunk warning. npm installation
reported 31 dependency audit warnings; the directly flagged package versions were
already present and unchanged in the original lockfile. No unrelated dependency
upgrades were performed. Automated DOM tests do not constitute a browser screenshot
or live-account visual review. Browser screenshot verification could not be run
because the browser access host was unavailable.
