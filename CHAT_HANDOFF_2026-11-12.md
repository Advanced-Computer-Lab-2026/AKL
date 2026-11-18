# Saved conversation: scheduling requirements and website testing

Saved: 12 November 2026
Project: `C:\Users\talag\AKL` — Jadwal (AKL)

This is a readable project handoff containing the requirements, reported implementation outcome, and website testing instructions from this conversation. It excludes internal reasoning and tool logs. Test results below record the implementation session; they are not a new test run on the save date.

## User's implementation request

Implement all the following requirements. Enforce role-based authorization and all rules server-side, make state-changing operations transactional, and add tests for each requirement, including a concurrent-completion test for 37. Run the tests before finishing.

### REQ 24 — Administrator; depends on 16, 23

Duplicate course offerings from a selected previous Winter, Spring or Summer term into a target academic term.

- Administrator selects the source academic year and season, and an existing target term.
- Copy the offered courses, assigned instructors, eligible major and semester groups, and lecture, tutorial and lab group structures including days, times, rooms and maximum capacities.
- Every copy is created as an unpublished draft in the target term.
- Do not copy enrolled students, assigned-student counts, remaining-capacity values, schedule assignments, swap or change requests, publication status or activity history.
- Recalculate remaining capacity from the copied maximum capacity.
- Flag room or instructor conflicts.
- Skip, never overwrite, any course offering that already exists in the target term.
- The Administrator must review and publish the copied offerings before scheduling uses them.

### REQ 35 — Normal Student; depends on 31, 34

Submit a whole-schedule swap request by selecting one or more desired group numbers before the deadline.

- The system auto-populates the student's current group number and complete current schedule from the processed record; the student cannot edit them.
- The student selects one or more eligible desired groups.
- A student may have only one active swap request.

### REQ 36 — Normal Student; depends on 30, 31

View open whole-schedule swap requests I am eligible to complete.

- A request is visible only when the viewer's current group is one of the requester's desired groups, both students have the exact same registered course-code set and term, and both schedules are processed.
- Show the requester's current group, complete schedule and desired group options.
- Do not reveal the requester's identity.

### REQ 37 — Normal Student; depends on 35

Complete an eligible open whole-schedule swap request and move into the requester's current group.

- Immediately before completion, revalidate the deadline, request status, desired-group membership, exact subject match, term and both processed schedules.
- Then atomically exchange the two students' group assignments and every lecture, tutorial and lab slot.
- No partial swap, and no change to either student's registered subjects.
- Only the first valid completion may succeed.

### REQ 38 — Normal Student; depends on 34

View my submitted or completed whole-schedule swap requests, their group details and statuses.

- Statuses are Open, Completed, Withdrawn and Expired.

### REQ 40 — Advising Student; depends on 30, 32

Request a change to one assigned lecture, tutorial or lab slot in my completed schedule before it is processed, with an optional preference note.

- Available only while the completed schedule is "Ready for Student Review" and before the advising deadline.
- The request identifies the course, component type and current slot.
- The preference note may mention a preferred group or day.
- The student cannot directly change the slot.
- Statuses are Pending, Approved, Rejected and Withdrawn, and the request should have room for the Advisor or Coordinator response and any approved replacement slot.

## Reported implementation outcome

All six requirements were implemented across the API and UI, including transactional offering copies, anonymous swaps, request history, advising slot changes, and server-side authorization.

Validation reported during implementation:

- Existing Jest suite: 34 suites passed, 696 tests passed, 12 pre-existing TODOs.
- New scheduling integration suite: 33 tests passed, including concurrent swap completion, competing submissions and copies, eligibility checks, and rollback tests.
- Existing extra-hours integration suite: 14 tests passed.
- Total executed passing tests: 743.
- Frontend production build and changed-file lint passed.
- Full frontend lint reported one pre-existing error in `frontend/src/pages/NotificationsPage.tsx:36` (`react-hooks/set-state-in-effect`).

Transactions require MongoDB Atlas or a replica set. The scheduling integration suite uses an isolated WiredTiger replica set, never the application database.

Implementation decisions and useful locations:

- In this application, a STANDARD schedule in a normal workflow status is the processed registration record, consistent with existing Req 31/32 behavior. There is no separate normal PROCESSED status.
- Swap matching compares exact course-code sets. Completion preserves each student's Course references and CourseEnrollment records while exchanging offering, template, group, and all six possible slot assignments.
- Swap completion leaves total seat counts unchanged and withdraws any stale open request belonging to the completing student.
- A pending advising change sets CHANGE_REQUEST_PENDING, preventing processing until withdrawal or a staff decision. Resolution returns the schedule to READY_FOR_STUDENT_REVIEW.
- Offering conflicts are calculated live. Copied assigned counts start at zero and remaining capacity is derived.
- Friday is included in the timetable and PDF when a real slot uses it.
- API/runtime documentation: `backend/docs/scheduling-requests.md`.
- Integration tests: `backend/tests/schedulingRequests.integration.cjs`.
- Services: `courseOfferingCopy.service.js`, `scheduleSwapRequest.service.js`, and `slotChangeRequest.service.js` under `backend/src/services/`.
- New request models: `ScheduleSwapRequest.model.js` and `SlotChangeRequest.model.js`.
- New request routes: `backend/src/routes/scheduleRequest.routes.js`.
- UI components: `SwapRequestsPanel.tsx`, `SlotChangeRequestsPanel.tsx`, and `CopyOfferingsForm.tsx`.
- Root `npm test` now runs the Jest suite followed by the scheduling integration suite.
- The separate existing integration suite runs with `npm --prefix backend run test:extra-hours`.
- PowerShell in this environment blocks `npm.ps1`; use `npm.cmd` when needed.
- The implementation session used `MONGOMS_SYSTEM_BINARY=C:\Users\talag\.cache\mongodb-binaries\mongod-x64-win32-6.0.14.exe` and `MONGOMS_VERSION=6.0.14` for local integration tests. These were command-local environment values.

## User's follow-up: exactly how to test each requirement in the website

The following instructions were based on the repository's navigation, components and development seed accounts, rather than inspecting or changing the live website database.

Open **http://localhost:5173**. The default seeded password is `Jadwal-Dev-2026!`, unless `SEED_PASSWORD` was configured differently.

### Test accounts

| Role | Account |
|---|---|
| Administrator | `karim.adel@guc.edu.eg` |
| Coordinator | `mona.hassan@guc.edu.eg` |
| Advisor | `nada.fawzy@guc.edu.eg` |
| Normal student A — Omar | `omar.khaled@student.guc.edu.eg` |
| Normal student B — Adam | `adam.mostafa@student.guc.edu.eg` |
| Normal student C — Ziad | `ziad.hossam@student.guc.edu.eg` |
| Advising student — Tamer | `tamer.wael@student.guc.edu.eg` |

### Prepare the test data

1. Log in as Administrator.
2. Open **Academic Terms → edit WINTER 2026-2027**.
3. Set both deadlines to a future date within that term, for example **31 December 2026**, and click **Save changes**. The seeded advising deadline is 15 October 2026 and swap deadline is 31 October 2026, so both are already past at the time of this conversation. If testing later, choose dates appropriate to the then-current term.
4. Log in as Coordinator.
5. Open **Students**, find each normal student, and open their **Schedule** tab.
6. Under **Assign to a schedule tutorial**, select and assign:

| Student | Template |
|---|---|
| Omar | CS, semester 3, group 1, tutorial 1 |
| Adam | CS, semester 3, group 2, tutorial 1 |
| Ziad | CS, semester 3, group 2, tutorial 2 |

7. Confirm all three schedules contain the same course codes. Record or screenshot each complete timetable.

Use **different browsers or separate browser profiles** for simultaneous sessions. Ordinary tabs share the login, and private windows in the same browser may also share a session.

### REQ 24 — Duplicate offerings

1. As Administrator, open **Academic Terms** and create an empty future target term. Example:

| Field | Value |
|---|---|
| Academic year | `2026-2027` |
| Season | `SPRING` |
| Term start / end | `2027-02-01` / `2027-05-31` |
| Teaching start / end | `2027-02-07` / `2027-05-20` |
| Advising deadline | `2027-02-28` |
| Swap deadline | `2027-03-07` |

Use an existing suitable target if this term already exists; terms cannot overlap.

2. Open **Course Offerings** at `/admin/offerings`.
3. Select **WINTER 2026-2027** in **Academic Term**.
4. Open a source offering's **View** dialog. Record instructors, eligible cohorts, and every lecture/tutorial/lab slot, including capacities.
5. Select the **SPRING target term**.
6. To test skipping, click **New Offering** and create one offering whose course already exists in the Winter source, such as `MATH 301`. Give it a recognizable capacity or instructor so its preservation can be checked.
7. Under **Copy offerings from a previous term**, choose **Source academic year: 2026-2027** and **Source season: WINTER**.
8. Click **Copy as unpublished drafts**.

Expected:

- The result reports copied offerings and at least one skipped offering.
- Every newly copied offering is **Unpublished**, even when its source is Published.
- In **View**, instructors, cohorts and slot structures match the source.
- A copied slot with maximum capacity 20 reads **0 / 20 (20 left)**.
- The pre-existing target offering retains its original values.
- Existing student schedules remain unchanged.

Additional checks:

1. Repeat the same copy: expect **0 copied** and existing offerings skipped.
2. For conflict flags, before copying into another empty target, create a target offering with a slot overlapping a different source course's day, time and room. Assign the same instructor to both offerings. After copying, expect room/instructor warnings. Open the copied offering's **View** dialog to see current warnings.
3. To publish, edit a copied offering, review its fields, and tick **Published**. Reload and confirm only that offering changed status.
4. Repeat with existing **Spring** and **Summer** sources to cover all source seasons.

### REQ 35 — Submit a whole-schedule swap

1. Log in as Omar.
2. Open **Switch groups** at `/student/switch-groups`.
3. Find **Request a whole-schedule swap**.
4. Confirm the displayed current group is **1**.
5. Expand **View my complete current schedule** and compare it with **My Schedule**.
6. Confirm neither the current group nor timetable has editable controls.
7. Select **Group 2** and click **Submit swap request**.

Expected:

- An **Open** entry appears under **My swap requests**.
- The current timetable stays unchanged.
- The form says an open request already exists and prevents another submission.

To test multiple selections:

1. Click **Withdraw request**.
2. Select two eligible group numbers, if shown, and submit again.
3. Confirm both desired numbers appear in the request.

The seeded catalogue has groups 1 and 2. Group 1 can be eligible when another tutorial within Omar's current group is available. For the next test, leave Omar with an **Open request including Group 2**.

### REQ 36 — Eligible anonymous requests

1. Leave Omar's request open.
2. Log in as Adam in a separate browser/profile.
3. Open **Switch groups → Open swaps you can complete**.

Expected:

- Omar's request appears because Adam is in desired group 2.
- It shows **Group 1**, the complete requester timetable and desired group options.
- It does not show Omar's name, email or student ID.

To test group filtering:

1. As Coordinator, temporarily assign Ziad to **group 1, tutorial 1**.
2. As Ziad, refresh **Switch groups**.
3. Omar's request should not appear when its only desired group is 2.
4. Restore Ziad to **group 2, tutorial 2** and refresh. The request should appear.

For course mismatch, use a normal student with different subjects. For example, assign Mariam Abouelnaga (`mariam.abouelnaga@student.guc.edu.eg`) to a **CS semester 7 group 2** template. Despite having group number 2, she should not see Omar's request.

### REQ 37 — Complete a swap

1. Record Omar's and Adam's group/tutorial, full lecture/tutorial/lab timetable, and course-code list under **Courses**.
2. As Adam, click **Exchange my whole schedule with group 1**.
3. Refresh **My Schedule** for both students.

Expected:

- Adam receives Omar's former group and complete timetable.
- Omar receives Adam's former group and complete timetable.
- Every lecture, tutorial and lab moves together.
- Neither student's course-code list changes.
- The request becomes **Completed** and disappears from open requests.

To test competing completions:

1. Restore the original assignments as Coordinator.
2. Have Omar submit a fresh request for group 2.
3. Load it as both Adam and Ziad in separate browser profiles.
4. Click both **Exchange my whole schedule…** buttons as close together as possible.

Expected: exactly one succeeds; the other receives a no-longer-eligible error. Omar exchanges only with the winner, and the losing student's schedule stays unchanged. The automated concurrency test verifies this deterministically against actual database transactions.

To test deadline revalidation:

1. Create another open request while the deadline is future.
2. Load it in Adam's browser.
3. As Administrator, change the current term's **swap deadline to yesterday** and save.
4. Without refreshing Adam's loaded page, click completion.

Expected: completion is rejected and both schedules remain unchanged. Restore the future deadline afterward.

### REQ 38 — History and statuses

As Omar, open **Switch groups → My swap requests**.

| Status | How to produce it |
|---|---|
| Open | Submit a request and leave it unanswered. |
| Withdrawn | Click **Withdraw request** on an open request. |
| Completed | Have an eligible student complete it. |
| Expired | Submit before the deadline, change the deadline to yesterday as Administrator, then refresh Omar's page. |

For each entry:

1. Expand **View group schedules**.
2. Confirm the original group and complete schedule are shown.
3. For Completed entries, confirm the exchanged group's schedule is also shown.
4. As the completing student, confirm the Completed swap also appears in their history.

Restore the future deadline before continuing. Withdraw open requests before resetting assignments for repeated tests.

### REQ 40 — Advising slot-change request

1. Log in as Tamer.
2. Open **My Schedule** at `/student/schedule`.
3. Confirm the status is **Ready for Student Review**.
4. Find **Slot change requests**.
5. Under **Assigned course and slot**, select one assigned lecture, tutorial or lab.
6. Optionally enter **Prefer group 3 or Tuesday**.
7. Click **Request slot change**.

Expected:

- A **Pending** request shows the selected course, component and current slot.
- The preference note appears.
- Tamer's actual timetable stays unchanged.
- The schedule changes to **Change Request Pending**.
- The student has no control for choosing a replacement directly.

Test the resolutions using separate fresh requests:

1. **Withdraw:** as Tamer, click **Withdraw request**. Expect Withdrawn, unchanged timetable and return to Ready for Student Review.
2. **Reject:** submit again. As Nada, open **Advising Students → Tamer → Schedule**. Under **Slot change requests**, enter a response and click **Reject request**. Tamer should see Rejected and the response, with unchanged timetable.
3. **Approve:** submit again. As Nada or Coordinator, choose an **Approved replacement slot**, enter a response and click **Approve replacement**. Choose a slot with available capacity and no overlap with the rest of the timetable.

After approval, verify:

- Status is Approved.
- Staff response and approved replacement are displayed.
- Only the requested slot changed.
- Other slots and registered course codes remain unchanged.
- Schedule returns to Ready for Student Review.

Finally, change the **advising deadline to yesterday**, refresh Tamer's page and confirm the request form is unavailable. A processed advising student, such as Youssef Ali, should also have no submission form.

Website checks cover visible workflows. Automated tests additionally cover rollback, exact term matching and server authorization when clients bypass the website controls.

## Continuing later

Ask the coding agent to read this file and `backend/docs/scheduling-requests.md`, inspect the current working tree, and continue from the saved context. Do not assume the recorded test results or seeded website data reflect later edits. No commit or deployment was requested or reported in this conversation.

## Continuation — 18 November 2026

Read this handoff and the scheduling API documentation, then validated the current workspace on `feature/req24-35-38-40-local`. HEAD was `366350c` (`Implement requirements 24, 35-38 and 40`), with substantial later changes already staged. The repairs in this continuation remain unstaged; the existing staging was preserved. No commit, deployment, application database reseeding, or live website mutation was performed.

Repairs made:

- Fixed frontend build errors by taking the first server validation message in the extra-hours decision and schedule reopening forms, and removing an unused dashboard type import.
- Added the missing normal-student blocking-step and advising lifecycle helpers used by the coordinator dashboard. Added tests covering all current normal statuses and advising lifecycle stages.
- Corrected the dashboard and its open-swap query to read the actual `Schedule.workflowStatus` field rather than the nonexistent `normalStatus` field.
- Updated older test mocks and assertions for the newer mandatory-removal and notification dependencies. The coordinator dashboard's schedule mock now respects workflow filters.
- Fixed notification pagination so stale data from an earlier page does not reset a newly selected page. Removed synchronous effect state changes in notification loading and the dashboard, and guarded dashboard responses against stale requests.
- Fixed Calendar OAuth callback handling: retain callback parameters until the result is consumed, reuse the exchange promise during Strict Mode effect replay, and ignore results from cleaned-up effects.
- Resolved all frontend lint errors, including the previously recorded notification page issue.

Fresh validation, all passing:

| Check | Result |
| --- | --- |
| Root `npm.cmd test` — Jest | 44 suites, 806 passed, 12 existing TODOs |
| Root `npm.cmd test` — scheduling integration | 33 passed, including concurrent swap completion and transactional rollback |
| `npm.cmd --prefix backend run test:extra-hours` | 30 passed |
| `npm.cmd --prefix backend run test:graduation-plans` | 47 passed |
| `npm.cmd --prefix frontend run build` | Passed |
| `npm.cmd --prefix frontend run lint` | Passed |

Total: **916 passing tests**, plus 12 existing TODOs. Integration runs used the same local MongoDB 6.0.14 binary documented above and isolated replica sets, not the application database.

Local validation logs are in `.cache/handoff-full-test.log`, `.cache/handoff-extra-hours-validation.log`, `.cache/handoff-graduation-plans-validation.log`, `.cache/handoff-frontend-build.log`, and `.cache/handoff-frontend-lint.log`. The production build still reports its existing large-chunk warning. Browser workflows and live Google OAuth were not exercised; the website instructions above remain a manual test checklist, not evidence of a fresh browser test.
