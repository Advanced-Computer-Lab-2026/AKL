# AKL

Jadwal, a schedule and advising system for GUC (Advanced Computer Lab). The repo has two apps:

- `backend/`: Express, Mongoose and MongoDB Atlas, on port 5050
- `frontend/`: React, Vite, TypeScript and React Router, on port 5173. Vite proxies `/api` to the backend.

## Getting started

```bash
npm install                      # root (concurrently)
npm --prefix backend install
npm --prefix frontend install

cp backend/.env.example backend/.env   # then fill in real values
npm run seed                     # create the development accounts
npm run dev                      # start the backend and frontend together
```

Open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Backend and frontend together |
| `npm run dev:backend` / `npm run dev:frontend` | One app only |
| `npm run seed` | Upsert the development accounts (backend) |
| `npm test` | Backend tests (Jest and Supertest, no database needed) |

## Environment variables (`backend/.env`)

See `backend/.env.example`. The server refuses to start when a required variable is missing.

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB Atlas connection string |
| `JWT_SECRET` | yes | At least 32 characters |
| `ACCESS_TOKEN_TTL` | yes | Token lifetime, e.g. `15m` |
| `PORT` | no | Defaults to `5050` (macOS uses 5000 for AirPlay) |
| `CLIENT_ORIGIN` | no | Origin allowed by CORS, defaults to `http://localhost:5173` |
| `SEED_PASSWORD` | no | Password for seeded accounts. Defaults to `Jadwal-Dev-2026!` |
| `NODE_ENV` | no | The seed script refuses to run when this is `production` |

## Login (Req 1)

### Seeded accounts

`npm run seed` only writes to a database whose name contains `test` (set in `MONGODB_URI`, e.g. `.../test`). It refuses to run against any other database and prints the database name before writing.

All seeded accounts use the same password: `SEED_PASSWORD`, or `Jadwal-Dev-2026!` if it isn't set. Running the seed again updates these accounts in place, so it is safe to repeat.

| Email | Role | Notes |
|---|---|---|
| `mona.hassan@guc.edu.eg` | Coordinator | |
| `karim.adel@guc.edu.eg` | Administrator | |
| `nada.fawzy@guc.edu.eg` | Advisor | |
| `omar.sherif@guc.edu.eg` | Advisor | |
| `sara.ahmed@student.guc.edu.eg` | Student, normal | Good standing |
| `youssef.ali@student.guc.edu.eg` | Student, advising | Probation, advised by Nada Fawzy |
| `laila.mahmoud@student.guc.edu.eg` | Student, advising | Failed courses, no advisor yet |
| `hana.tarek@student.guc.edu.eg` | Student, normal | Inactive, so login returns 403 |

Senior-year advising students, for graduation plans (the Graduation Plans list shows only the signed-in advisor's own students, from semester 9 up). Each has a full history and a processed schedule for the current Winter term. A plan covers the term in progress and the two after it (Winter, Spring, Summer). Run `npm run seed` and then `npm run seed:records` (from `backend/`):

| Email | Student | What to try |
|---|---|---|
| `ahmed.tawfik@student.guc.edu.eg` | CS, semester 10, advised by Nada | CSEN 9045 and HUMA 1001 are left (8 h); 24 h allowed per term |
| `lina.farouk@student.guc.edu.eg` | DMET, semester 10, advised by Nada | DMET 8491, HUMA 1001 and the unattended DMET 601 are left |
| `yasmin.hosny@student.guc.edu.eg` | CS, semester 10, advised by Omar | One failed course left (CSEN 502) |
| `nermine.salah@student.guc.edu.eg` | DMET, semester 10, advised by Omar | Three failed courses left (DMET 501, DMET 502, MATH 501) |
| `tarek.elsayed@student.guc.edu.eg` | CS, semester 9, probation, advised by Nada | All of semester 10 (28 h) left; 18 h allowed per term, so the hours bar turns yellow above 18 and red above 34 |

Seeded courses in odd semesters are offered in Winter, in even semesters in Spring (placeholder: the curriculum sheet has no season data).

To add accounts (for example the evaluation set), add entries to `backend/src/scripts/seedData.js`.

### Rules

- There is no sign-up. Accounts already exist in the database.
- Staff (advisor, coordinator, administrator) must use exactly `@guc.edu.eg`. Students must use exactly `@student.guc.edu.eg`. The check compares the text after the last `@`, so a subdomain or suffix doesn't pass. It is enforced by the User model and again at login.
- Only active accounts can log in. Every authenticated request checks again, so deactivating a user ends their session.

### API

All responses use the team envelope: `{ success: true, data }` or `{ success: false, error: { message, code, details? } }`.

| Method and path | Auth | Description |
|---|---|---|
| `POST /api/auth/login` | none | Body `{ email, password }`. Returns `{ token, user }`. Limited to 10 attempts per 15 minutes per IP. |
| `GET /api/auth/me` | Bearer token | Returns `{ user }`, read fresh from the database |

`user` is `{ id, fullName, email, role, isActive, studentProfile? }`. For students, `studentProfile` holds their academic data and the derived `scheduleStatus`. Advising students also get `advisingReason` and `assignedAdvisor` (`{ fullName, email }` or `null`). Password hashes and OTP data are never returned.

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid body. Field messages are in `error.details.fieldErrors`. |
| 401 | `INVALID_CREDENTIALS` | Unknown email, wrong password, or an email domain that doesn't match the role. The message is the same in all three cases. |
| 401 | `UNAUTHENTICATED` / `INVALID_TOKEN` | Missing, invalid or expired token |
| 403 | `ACCOUNT_INACTIVE` | Correct password, but the account is inactive |
| 403 | `FORBIDDEN` | `requireRole(...)` rejected the user's role |
| 429 | `TOO_MANY_ATTEMPTS` | Login rate limit reached |

To protect a new route, use `authenticate` from `middleware/auth.middleware.js` and `requireRole(Role.X, ...)` from `middleware/role.middleware.js`.

### Frontend routes

| Route | Who | Page |
|---|---|---|
| `/` | Logged out | Login. Logged-in users are redirected to their dashboard. |
| `/forgot-password` | Logged out | Email an OTP, then set a new password (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`; needs `SMTP_*` in `.env`) |
| `/student` | Students | Profile card, plus advising details for advising students |
| `/advisor`, `/coordinator`, `/admin` | Matching role only | Placeholder dashboards |

Opening another role's dashboard redirects to your own. The session (token and user) is kept in `localStorage` and refreshed from `/api/auth/me` on load. Any 401 logs you out and returns you to `/`. There are no refresh tokens yet, so you log in again when `ACCESS_TOKEN_TTL` expires.

## Academic terms (Req 17-18)

Administrators create and update terms. A term is identified by `academicYear` (`YYYY-YYYY`, e.g. `2026-2027`) and `season` (`WINTER`, `SPRING`, `SUMMER`). Both are fixed after creation; only the dates can change.

### Rules

- Dates are sent and returned as `YYYY-MM-DD`. Start dates are stored at the start of the day (UTC), and end dates and deadlines at the end of the day (UTC), so a deadline is valid for its whole day.
- Order: `termStart` <= `teachingStart` < `teachingEnd` <= `termEnd`. Both deadlines fall between `termStart` and `termEnd`.
- Terms can't overlap. Each term has a derived `status`: `UPCOMING`, `CURRENT` or `PAST`.

### API (Administrator only)

| Method and path | Description |
|---|---|
| `GET /api/academic-terms` | All terms, newest first |
| `POST /api/academic-terms` | Create a term. Body: `academicYear`, `season`, `termStart`, `teachingStart`, `teachingEnd`, `termEnd`, `advisingDeadline`, `swapDeadline` |
| `GET /api/academic-terms/:termId` | One term |
| `PATCH /api/academic-terms/:termId` | Change any of the dates. At least one date is required, and `academicYear`/`season` are rejected. |

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad body or date order. Field messages are in `error.details.fieldErrors`. |
| 400 | `INVALID_TERM_ID` | `:termId` is not a valid id |
| 404 | `TERM_NOT_FOUND` | No term with that id |
| 409 | `TERM_ALREADY_EXISTS` | That year and season already exists |
| 409 | `TERM_OVERLAP` | The dates overlap another term |

### Frontend routes (Administrator)

| Route | Page |
|---|---|
| `/admin/terms` | Term list |
| `/admin/terms/new` | Create a term |
| `/admin/terms/:termId` | Edit a term's dates |

## Course catalogue (Req 19-22)

Administrators create, view, update and delete courses. Courses are identified by code, recommended semester and major: two courses clash when they have the same code and semester and share at least one major (CS+DMET clashes with CS). The CSV import (`POST /api/courses/import`) uses the same rule.

### Rules

- Codes are trimmed, collapsed to single spaces and upper-cased. Credit hours can't be negative, the semester is 1 to 10, and at least one major and one offering season are required. Duplicate majors, seasons and prerequisites are removed.
- Prerequisites are sent as course ids. Each must exist, be available, share a major with the course, and not be the course itself. A change can't make a course depend on itself through a chain of prerequisites.
- Deleting is a soft delete (`isAvailable: false`) because schedules and transcripts point at courses. A course can't be deleted while an available course lists it as a prerequisite. Deleting a deleted course does nothing.
- A deleted course still holds its code, so creating it again returns `COURSE_DELETED_EXISTS`. Restore it with `PATCH { "isAvailable": true }`.
- Responses use `id` for the course and `prerequisites: [{ id, code, name }]`.

### API (Administrator only)

| Method and path | Description |
|---|---|
| `GET /api/courses` | Paginated list, sorted by code. Query: `page`, `limit` (max 100), `search` (code or name), `major`, `semester`, `courseType`, `season`, `availability` (`AVAILABLE` default, `DELETED`, `ALL`). Returns `meta: { page, limit, total }`. |
| `POST /api/courses` | Create. Body: `code`, `name`, `creditHours`, `courseType`, `majors`, `recommendedSemester`, `offeringSeasons`; optional `faculty`, `prerequisites` |
| `GET /api/courses/:courseId` | One course with its prerequisites resolved |
| `PATCH /api/courses/:courseId` | Change any of those fields, or `isAvailable`. At least one field is required. |
| `DELETE /api/courses/:courseId` | Soft delete. Returns the course. |

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad body or query, or invalid prerequisites. Field messages are in `error.details.fieldErrors`. |
| 400 | `INVALID_COURSE_ID` | `:courseId` is not a valid id |
| 404 | `COURSE_NOT_FOUND` | No course with that id |
| 409 | `COURSE_ALREADY_EXISTS` | Same code and semester with a shared major. `details.courseId` is the existing course. |
| 409 | `COURSE_DELETED_EXISTS` | The clashing course was deleted; restore it instead |
| 409 | `COURSE_IN_USE` | An available course needs this one as a prerequisite |

### Frontend routes (Administrator)

| Route | Page |
|---|---|
| `/admin/courses` | Catalogue: search and filters, table, details dialog, delete and restore |
| `/admin/courses/new` | Create a course |
| `/admin/courses/:courseId` | Edit a course |

## Student dashboard

| Endpoint | Who | `data` |
|---|---|---|
| `GET /api/students/me/term` | Students | `{ academicYear, season, teachingStart, teachingEnd, advisingDeadline, swapDeadline }`, or `null` between terms |

Errors: 401, 403 `FORBIDDEN`.

## Switch groups: swap options (Req 34)

A normal student sees every schedule they could swap their whole schedule for, one at a time, each with its complete week. Read-only: the swap itself is a later requirement.

### Rules

- Only normal students. Advising students and other roles get 403 `FORBIDDEN`. The student type comes from the database, never from the request.
- An option is a published schedule template of the current term, for the student's major and semester, whose course set is exactly the student's: no extra and no missing course. Courses are compared by id, because course codes aren't unique.
- The student's own template is never offered. Other tutorials of their own group are.
- Sorted by group number, then tutorial. No capacity numbers or other students' data are returned.

### API

| Endpoint | Description |
|---|---|
| `GET /api/schedules/me/swap-options` | Student, normal only. Returns `{ term, current: { templateId, groupNumber, tutorial }, options: [{ templateId, groupNumber, tutorial, courses, week, daysOff }] }`. `options` is `[]` when none match. |

| Status | Code | When |
|---|---|---|
| 401 | | No or invalid token |
| 403 | `FORBIDDEN` | Not a student, or an advising student |
| 404 | `NO_ACTIVE_TERM` | No term is in progress |
| 404 | `SCHEDULE_NOT_FOUND` | The student has no schedule this term |

### Postman checks

1. Log in as a normal student who has been assigned a published template, then `GET /api/schedules/me/swap-options` with the token: 200, `options` sorted by group then tutorial, each with a full `week`, and the student's own `templateId` not among them.
2. Same request with an advising student's token: 403 `FORBIDDEN`.
3. Same request with an advisor's (or coordinator's, or administrator's) token: 403 `FORBIDDEN`.
4. Same request with no `Authorization` header: 401.
5. A normal student with no schedule this term: 404 `SCHEDULE_NOT_FOUND`.
6. As the coordinator, unpublish one of the returned templates (or add a course to it), then repeat check 1: that option is gone.
7. A normal student whose course set no other published template shares: 200 with `options: []`.

### Frontend route (normal students)

| Route | Page |
|---|---|
| `/student/switch-groups` | "Switch groups" in the sidebar: one option at a time with previous/next buttons, swipe, left/right arrow keys and a "Jump to a group" list |

## Slot-change requests: staff side (Req 43-48)

An advising student asks to move one lecture, tutorial or lab of their Ready for Student Review schedule (Req 40-42, the student side, are separate). An Advisor or Coordinator lists, searches and filters those requests, compares the current slot with the alternatives, and approves or rejects. The collection is `slotChangeRequests` (see `backend/docs/SchemaPlan.md`, section 7.1).

### Rules

- An Advisor sees only the requests of students they currently advise. A Coordinator sees all of them. Another Advisor's request is a 404, so its existence isn't revealed. Administrators and students get 403.
- The list shows the current term's requests, pending ones first, then newest first. Search matches the student ID (`64-12345`, with or without the dash), name or email, or the course code. Filters (status, advisor, course, submission date) combine with each other and with the search. Only a Coordinator can filter by advisor.
- A pending request opens with a comparison: the student's current slot beside every other group of the same course and component, with the seats left and each timetable clash with the rest of the schedule. A group that is full, overlaps something, or is already one of the course's slots can't be chosen.
- Approval needs a replacement group of the same course and component. The server checks seats and clashes again, then, in one transaction, takes the new seat, gives back the old one, updates the schedule entry (and `reservedSlots`), saves the decision, the audit entry and the student's notification. Two requests racing for the last seat can't both win. If anything fails, nothing changes.
- Rejection changes nothing else. A decided request can't be decided again (409). Once the schedule is no longer Ready for Student Review (processed, or reopened as a draft), or no longer holds the requested slot, the request can only be rejected.
- The schedule stays Ready for Student Review while requests are pending. Marking it ready is unaffected, but processing is blocked until no request is pending (`SLOT_CHANGE_PENDING` in the schedule's validation). Pending requests also show in the advising list's pending-request filter and the coordinator dashboard.

### API (Advisor and Coordinator)

| Endpoint | Description |
|---|---|
| `GET /api/slot-change-requests` | Query (all optional): `q`, `status`, `advisor`, `course` (ids), `from`, `to` (a day or an ISO date-time), `page`, `limit`. Returns `meta: { page, limit, total, totalPages, term, counts: { all, pending }, options: { courses, advisors } }`. |
| `GET /api/slot-change-requests/:requestId` | The request and, while pending, `comparison: { canApprove, approveBlock, current, alternatives }`. |
| `POST /api/slot-change-requests/:requestId/decision` | Body `{ decision: "APPROVED" \| "REJECTED", replacementSlotId (to approve), note? }`. Returns the decided request. |

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` / `INVALID_REQUEST_ID` / `INVALID_REPLACEMENT` | Bad query or body, or a replacement that isn't another group of the same course and component |
| 404 | `REQUEST_NOT_FOUND` | No such request, or an Advisor asking about another advisor's student |
| 409 | `REQUEST_ALREADY_DECIDED` | The request was already approved, rejected or withdrawn |
| 409 | `SLOT_FULL` / `SLOT_CLASH` / `SAME_SLOT` / `ALREADY_HELD` | The chosen group is full, overlaps the schedule, or is the one the student has |
| 409 | `SLOT_CHANGE_CLOSED` / `SLOT_NOT_IN_SCHEDULE` | The schedule is no longer ready for review, or no longer holds the slot |

### Frontend routes

| Route | Who | Page |
|---|---|---|
| `/advisor/slot-changes`, `/coordinator/slot-changes` | Advisor, Coordinator | "Slot Changes" in the sidebar: search, filters, the list |
| `/advisor/slot-changes/:requestId`, `/coordinator/slot-changes/:requestId` | Advisor, Coordinator | The request, the comparison and the decision |

Search, filters and page are kept in the URL, so Back from a request returns to the same list.

### Try it

Needs `npm run seed` first. `npm run seed:slot-changes` (from `backend/`) adds requests for two students whose schedules are Ready for Student Review: Tamer Wael (advised by Nada) and Hoda Samy (advised by Omar), including one approved through the real service. It skips a student who already has requests and refuses a database whose name doesn't contain `test`.

1. Sign in as `nada.fawzy@guc.edu.eg`, open Slot Changes, open Tamer's CSEN 501 request, choose a group, approve. The student gets a notification.
2. Sign in as the Coordinator, open Hoda's CSEN 502 request: group 2 clashes with her CSEN 501 tutorial and can't be chosen.
3. As Omar, try to open Tamer's request link: 404.

### Tests

`npm test` covers the validators, the comparison rules and route access. `npm run test:slot-changes` runs the integration suite (scoping, search and filters, the transaction, the last-seat race) on a disposable MongoDB replica set; set `INTEGRATION_MONGODB_URI` (a replica set whose database name contains `integration-test`) to use one you already have instead of mongodb-memory-server.

## Advising summary: credit hours and bachelor-project eligibility (Req 59)

An Advisor, Coordinator or Administrator sees an advising student's advising reason, credit-hour allowance, schedule status and bachelor-project eligibility. Everything is worked out by the system from the student's record; nothing is chosen by hand.

### Rules

- **Allowance by semester:** 34 hours for semesters 3-4, 30 for 5-6, 28 for 7 and 24 from 8. The requirements define none for semesters 1-2, so the summary says so instead of inventing one.
- **Probation:** a student is on probation when their academic standing is probation or their GPA is 3.70 or above (a higher GPA is worse on the GUC scale). A probation student gets 25% fewer hours, rounded up (34 -> 26, 30 -> 23, 28 -> 21, 24 -> 18), and can't receive extra hours. The schedule's hour limit uses the same rule (`utils/creditHours.js`).
- **Schedule status:** calculated, never chosen. The stored status follows the draft and the processing actions (`NOT_STARTED` when there is no schedule yet, draft, ready for student review, processed, reopened). A draft that is still being built is refined by what is waiting on it: a pending extra-hours approval shows as `PENDING_APPROVAL`, an approved request the student hasn't settled (or a payment still running) as `AWAITING_PAYMENT_CHOICE`, and a deferred charge as `DEFERRED_TO_NEXT_INSTALLMENT`; paying, withdrawing or a rejection ends the wait. Staff see the calculated status everywhere (advising list and details, directory, summary, schedule header, coordinator dashboard); the stored one is what the edit rules keep checking, so nothing about editing changes. `READY_TO_PROCESS` is not produced: there is no student acceptance step to put between review and processing.
- **Bachelor project:** the student must have completed every course of semesters 1-6 of their major (electives left out) and every English course: AS 102, SM 101, CPS 402 and RPW 401, as on the requirement sheet's curriculum tab. One or two failed courses from semesters 1-6 are allowed when all the English courses are complete. A course never taken, unattended or still in progress is not complete and is not excused; a failed English course is never excused. An English course the catalogue doesn't have for the student's major can't be completed, so it blocks (and is listed as "not in the catalogue") instead of being left out. The summary lists what is missing.

### API

| Endpoint | Description |
|---|---|
| `GET /api/students/:studentId/advising-summary` | Advisor (active), Coordinator, Administrator. Returns `{ student, advisingReason, term, schedule: { workflowStatus, lastUpdatedAt, blockingStep }, creditHours: { semester, standard, allowed, isReduced, probation, canReceiveExtraHours, maxHours }, bachelorProject: { isEligible, summary, reasons, english, failedCourses, notCompletedCourses, completedCount, totalCount, maxFailedAllowed } }`. |

| Status | Code | When |
|---|---|---|
| 400 | `INVALID_STUDENT_ID` | `:studentId` is not a valid id |
| 403 | `FORBIDDEN` / `ADVISOR_NOT_ACTIVE` | A student, or an advisor removed from the advising system |
| 404 | `STUDENT_NOT_FOUND` | Not an advising student |

### Frontend

The "Credit hours and bachelor project" card sits on an advising student's Details page for all three roles (`/advisor/students/:studentId`, `/coordinator/students/:studentId`, `/admin/students/:studentId`), under the cards that already show the advising reason and the schedule status. The bachelor-project half says "Eligible" or "Not eligible" once, shows progress on the shared progress bar (`40 / 42 courses`), then lists the courses that matter, ticked or crossed with no headings: what is left first, then the English courses. A long list shows its first five rows and a "Show N more" button.

### Try it

After `npm run seed` and `npm run seed:records`: Yasmin Hosny (one failed course, eligible), Nermine Salah (three failed courses, not eligible), Tarek El-Sayed (probation: 24 -> 18 hours), Laila Mahmoud (semester 4, nowhere near eligible).

`npm test` covers the rules; `npm run test:advising-summary` runs the integration suite (same options as `test:slot-changes`).

## Bachelor project (Req 60)

An Advisor or Coordinator adds the bachelor project to an eligible advising student's schedule and chooses whether it is taken in Winter or Spring (Req 59 decides who is eligible). The choice names one term, the next one of that season counting the current term, and is stored on the student (`users.studentProfile.bachelorProject`, see `backend/docs/SchemaPlan.md`, section 7.2). It is not a course: it holds no slot or seat.

**Only the chosen term is affected.** Choosing the current term applies the rules below to its schedule straight away. Choosing a later one only records it (the schedule header says "Bachelor project planned for Spring 2027"): this term keeps its normal allowance and courses, and the rules start when that term becomes the current one. Once its term is over the project shows as "Taken in ..." and affects nothing.

### Rules

- **Who and when:** only an eligible student (Req 59). Giving this term the project, or taking it away, needs this term's schedule to be a draft (not started, draft or reopened), and adding it also needs the advising period to be open. Planning, changing or removing a later term's project is allowed whatever this term's schedule status. A student with no schedule who takes it this term gets a draft that holds just the project, and a schedule with only the project is valid: it can be marked ready and processed ("up to four courses" includes none). A project planned earlier has no draft when its term starts; choosing that term again in the card makes one. Every change is in the audit log.
- **Extra hours:** in the project's term every course on that term's schedule is extra hours and follows the existing approval and payment flow; the usable allowance shows as 0. The schedule's usable hours are the settled extra hours (never more than 34), and an extra-hours request isn't limited to allowance + 3. Req 60 says the courses taken with the project are treated as extra hours; counting courses added before the project, and skipping Req 83's three-hour limit, are our readings of what it leaves unsaid. Approval alone adds nothing; the hours become usable once the student pays or defers. Probation students can't receive extra hours at all.
- **Course mix:** at most two core courses and two humanities, so at most four courses with the project. Humanities are German courses (`DE ...`), Seminar, Introduction to Management and Project Management; any other course counts as core. A schedule that breaks this can be saved while drafting, but validation lists it and blocks marking it ready, and an extra-hours request that breaks it is refused.

### API (Advisor and Coordinator)

| Endpoint | Description |
|---|---|
| `GET /api/students/:studentId/bachelor-project` | `{ project: { season, academicYear, addedAt, timing: "THIS_TERM" \| "UPCOMING" \| "PAST" }, term, eligibility, options: [{ season, academicYear, isThisTerm, canChoose }], limits, workflowStatus, canRemove, editBlock }` |
| `PUT /api/students/:studentId/bachelor-project` | Body `{ season: "WINTER" \| "SPRING" }`. Adds the project, or moves it, to the next term of that season. |
| `DELETE /api/students/:studentId/bachelor-project` | Takes it off. |

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` / `INVALID_STUDENT_ID` | The season isn't Winter or Spring, or a bad id |
| 404 | `STUDENT_NOT_FOUND` / `NO_BACHELOR_PROJECT` | Not an advising student, or nothing to remove |
| 409 | `NOT_ELIGIBLE` | The student isn't eligible; the message lists what is missing |
| 409 | `INVALID_WORKFLOW_STATE` / `ADVISING_CLOSED` | The change affects this term and its schedule isn't a draft (reopen it first), or the advising period is closed |

**Checked again, and recorded:** eligibility is re-checked whenever a schedule in the project's term is validated, so a student who stops being eligible after the project was added gets a `BACHELOR_NOT_ELIGIBLE` issue that blocks marking ready and processing (drafts can still be saved; removing the project clears it). The project has no course to enroll in, so the student hears of it in the Ready for Student Review and Processed notifications ("with your bachelor project in Spring"), sees it on My Schedule once the schedule is released, and the processing audit entry records the season.

The schedule view (`GET /api/students/:studentId/schedule`) carries `bachelorProject` (`{ season, academicYear, addedAt, isThisTerm }`, or null) and `calculatedStatus`, the credit-hours payload shows `allowed: 0` with a `bachelorProject` in the project's term, and validation adds a `BACHELOR_PROJECT` category.

Projects saved before this change were stored on a schedule (`schedules.bachelorProject`), which is no longer read. Move them to the students once, from `backend/`: `npm run migrate:bachelor-projects` previews what would change, and `npm run migrate:bachelor-projects -- --apply` makes the changes. It uses the database in `MONGODB_URI`, and never brings back a project that was changed or removed since.

### Frontend

A "Bachelor project" card on an advising student's Schedule tab (`/advisor/students/:studentId/schedule`, `/coordinator/students/:studentId/schedule`): eligibility with what is missing, a term picker ("Winter 2026 (this term)", "Spring 2027") with a line saying what the choice does, "Add to schedule" or "Save for later", and "Change term" / "Remove project" once it is saved. The schedule header names the project's term; in that term the hours summary notes that other courses are extra hours, and the validation card lists the new checks.

### Try it

Needs `npm run seed` and `npm run seed:records`. Ahmed Tawfik, Tarek El-Sayed and Yasmin Hosny are eligible but their schedules are processed: reopen one (Schedule tab, Reopen schedule), then add the project. The advising period must still be open (the seeded term's deadline has passed in a database seeded long ago; an administrator can move it on Academic Terms). Tamer Wael shows a student who isn't eligible.

`npm test` covers the course-mix rules and route access; `npm run test:bachelor-project` runs the integration suite, including a project through a real extra-hours request, approval and wallet payment.

## Peer tutoring

Students teach each other the courses they did well in. A student asks to tutor a course they passed and, once a Coordinator approves, runs revision sessions others join, and is rated by the students who came, so better tutors rise to the top. Students can also find a one-to-one study partner: each explains a course they are strong in and gets help with one they aren't. It is a students' feature, plus a Tutor Requests page for Coordinators, with its own five collections (see `backend/docs/SchemaPlan.md`, section 9); it reads users, courses and passed enrollments and changes nothing else.

### Rules

- A student can ask to tutor a course they passed (up to 10 courses): they say why they're a good fit, any experience helping others, and what students will read. A Coordinator approves the request or rejects it with a reason; until it is approved the course is hidden from other students and can't get sessions. A rejected request can be changed and sent again, and a waiting one withdrawn.
- The tutor's grade is shown to students only if they choose to; the Coordinator always sees it. Pausing hides the course from Find a tutor; a course can be removed only while it has never had a session.
- Tutors are ranked by a Bayesian average: everyone starts at 3.5 stars as if they had three average reviews, so one five-star review doesn't outrank many good ones. Ties go to more reviews.
- A session is in the future (up to 90 days ahead), 30 minutes to 4 hours long, on campus or online (an `https://` link, shown only to the tutor and to students who joined). Neither the tutor nor a student can be in two sessions at once. Seats are taken atomically, so two students can't both get the last one. Joining and leaving close when the session starts.
- Only students who attended can rate a session, once it has ended. They can change their rating later. Reviews are shown without the reviewer's name.
- Study partners: a student lists the courses they want help with and turns on "Find me a study partner". Suggestions are visible students who tutor one of those courses, two-way matches first. One open request per pair, at most 10 sent and pending at once. Email addresses are shared only once a request is accepted. Either partner can end a partnership.

### API (students only)

Everything is under `/api/peer-tutoring`.

| Endpoint | Description |
|---|---|
| `GET /courses` | Courses the student can tutor, can ask help in, and that have tutors |
| `GET /profile`, `PUT /profile` | Study-partner settings: `{ seekingCourseIds, isPartnerVisible, bio }` |
| `GET /tutors`, `GET /tutors/:offerId` | Ranked tutors (`course`, `q`, `page`, `limit`), and one tutor with upcoming sessions, the rating breakdown and recent reviews |
| `GET /offers/mine`, `POST /offers`, `PATCH /offers/:offerId`, `DELETE /offers/:offerId` | The courses the student tutors |
| `GET /sessions`, `GET /sessions/mine` | Sessions the student can join (`course`, `q`, `page`, `limit`), and their own: upcoming and past |
| `POST /sessions`, `GET /sessions/:sessionId`, `PATCH /sessions/:sessionId`, `POST /sessions/:sessionId/cancel` | Scheduling and running a session |
| `POST /sessions/:sessionId/join`, `DELETE /sessions/:sessionId/join` | Joining and leaving |
| `PUT /sessions/:sessionId/review` | `{ rating: 1-5, comment? }` |
| `GET /partners`, `POST /partners/requests`, `POST /partners/requests/:requestId/respond`, `.../cancel`, `.../end` | Study partners |

Coordinators review requests under `/api/tutor-applications`:

| Endpoint | Description |
|---|---|
| `GET /tutor-applications` | Requests with the student, their grade and answers (`status` = `PENDING` (default), `APPROVED`, `REJECTED` or `ALL`; `q`, `page`, `limit`); `meta.counts.pending` |
| `POST /tutor-applications/:offerId/decision` | `{ decision: APPROVED \| REJECTED, note }`; a note is required to reject |

Errors use the usual envelope; the codes include `COURSE_NOT_PASSED`, `OFFER_EXISTS`, `OFFER_NOT_APPROVED`, `APPLICATION_ALREADY_DECIDED`, `OFFER_HAS_SESSIONS`, `OFFER_PAUSED`, `SESSION_CLASH`, `SESSION_FULL`, `SESSION_STARTED`, `CAPACITY_TOO_LOW`, `NOT_AN_ATTENDEE`, `SESSION_NOT_OVER`, `PARTNER_NOT_AVAILABLE`, `PARTNER_REQUEST_EXISTS` and `REQUEST_ALREADY_CLOSED`.

### Frontend routes

| Route | Page |
|---|---|
| `/student/peer-tutoring` | "Peer Tutoring" in the sidebar. Tabs: Find a tutor, Sessions, Teaching, Study partners |
| `/student/peer-tutoring/tutors/:offerId` | A tutor: their course, upcoming sessions and ratings |
| `/student/peer-tutoring/sessions/:sessionId` | A session: details, and for its tutor the students who joined, changes and cancelling |
| `/coordinator/tutor-requests` | "Tutor Requests" in the Coordinator's sidebar: approve or reject students' requests to tutor |

### Try it

Needs `npm run seed` and `npm run seed:records`. `npm run seed:peer-tutoring` (from `backend/`) adds ten approved tutor courses with past sessions, reviews and upcoming sessions, five tutoring requests waiting for the Coordinator and two rejected ones, and study-partner requests. It only adds: what students made themselves is kept, and running it again skips what is there (`-- --reset` first removes only its own demo data). It refuses a database whose name doesn't contain `test`.

1. Sign in as `youssef.ali@student.guc.edu.eg`. Find a tutor ranks three CSEN 301 tutors; filter by MATH 301.
2. Sessions: join one, rate the integrals session you attended. Teaching: schedule a session for CSEN 202; CSEN 102 is waiting for approval and PHYS 202 was rejected, so ask again.
3. Sign in as `mona.hassan@guc.edu.eg` (Coordinator) and open Tutor Requests: approve one and reject one with a reason.
4. Study partners: accept Laila's request (her email appears), or ask Hassan.
5. Sign in as `sara.ahmed@student.guc.edu.eg`, who has passed nothing yet, to see the empty states.

### Tests

`npm test` covers the ranking and helpers, the validators and route access. `npm run test:peer-tutoring` runs the integration suite (who can tutor what, approving and rejecting requests, the ranking, seats and the last-seat race, clashes, cancelling, reviews and study partners) on mongodb-memory-server, or on `INTEGRATION_MONGODB_URI` (a database whose name contains `integration-test`).

## Messaging

Students and advisors can chat, and each tutoring session has a group chat. Nobody else can message anyone. It adds two collections, `conversations` and `messages` (see `backend/docs/SchemaPlan.md`, section 10), and a socket.io connection on the same port for live messages and video calls. Every chat has a Video call button; the calls run browser to browser (WebRTC) and nothing is recorded or stored.

### Rules

- Advisor chat: an advising student and their current, active advisor. If the student is moved to another advisor, the old chat stays readable but takes no new messages, and a new chat starts with the new advisor.
- Session chat: the session's tutor and its current attendees. A student who leaves the session loses the chat, and nobody can be added after the session. It takes messages until 7 days after the session ends, and never once the session is cancelled.
- A student can leave a chat (they stop receiving messages and can't send, but can still read it) or delete it (it and its history disappear for them only). Both are permanent. Advisors can't leave or delete.
- A person who isn't in a chat gets the same 404 as for a chat that doesn't exist.
- Camera and microphone need `localhost` or HTTPS.

### Endpoints (`/api/messages`, students and advisors only)

| Method and path | Purpose |
|---|---|
| `GET /conversations` | The signed-in user's chats, with unread counts |
| `POST /conversations/advising` | Open the advisor chat (`studentId` for advisors) |
| `POST /conversations/session` | Open a session's group chat (`sessionId`) |
| `GET /conversations/:id/messages?before=` | Messages, oldest first, 30 at a time |
| `POST /conversations/:id/messages` | Send a message (`body`, 1-2000 characters) |
| `POST /conversations/:id/read` | Mark the chat read |
| `POST /conversations/:id/leave` | Leave (students) |
| `DELETE /conversations/:id` | Delete for me (students) |

Errors: `CHAT_NOT_FOUND` (404), `CHAT_CLOSED` (409), `NO_ADVISOR` (404), `NOT_YOUR_STUDENT` (403).
