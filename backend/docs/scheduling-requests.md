# Offering copies and schedule requests

REQ 24, 35-38 and 40 are available through the existing Course Offerings,
Switch Groups and My Schedule screens. Advisors and Coordinators respond to
slot changes from the student's schedule screen.

## Runtime

Use a MongoDB replica set (including Atlas) or a sharded deployment. Offering
copies, swap mutations, expiration, and slot-change mutations use MongoDB
transactions with snapshot reads and majority writes. They intentionally have
no nontransactional fallback. New collections and partial unique indexes are
registered through the existing Mongoose model initialization.

A STANDARD schedule in one of the application's normal workflow statuses is
the processed registration record, as in the existing Req 31/32 behavior.
There is no separate normal PROCESSED status. Swaps additionally validate its
complete course and slot records. Course matching uses the exact set of course
codes, rather than catalogue IDs. Each student's Course references and
CourseEnrollment records are preserved while offering, template, group and all
six possible slot assignments are exchanged. Seat counts remain unchanged.

A pending advising slot-change request sets CHANGE_REQUEST_PENDING, blocking
processing and draft edits until it is withdrawn or answered. Approval chooses
a different slot of the same offering and component, checks capacity and clashes,
and moves any already-reserved seat in the same transaction. The schedule
returns to READY_FOR_STUDENT_REVIEW after the request is resolved.

## API

All paths are relative to `/api`; authentication is required. IDs in mutation
paths and request bodies are validated. Bodies with defined fields reject extra fields.

| Method and path                                          | Role                          | Body / behavior                                                                                                                                   |
| -------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST `/course-offerings/duplicate`                       | Administrator                 | `sourceAcademicYear`, `sourceSeason`, `targetTermId`; returns copied offerings, skipped offerings and conflict flags. Source must precede target. |
| GET `/course-offerings/:id/conflicts`                    | Administrator                 | Live room and instructor conflicts, including unpublished drafts.                                                                                 |
| GET `/schedules/me/swap-requests/context`                | Normal student                | Read-only current schedule, eligible desired group numbers, deadline.                                                                             |
| POST `/schedules/me/swap-requests`                       | Normal student                | `desiredGroups`: one or more eligible group numbers. Current assignments come from the database.                                                  |
| GET `/schedules/me/swap-requests/open`                   | Normal student                | Anonymous eligible requests, complete requester schedules and desired group options.                                                              |
| POST `/schedules/me/swap-requests/:requestId/complete`   | Normal student                | Revalidates eligibility and deadline; atomically exchanges both schedules.                                                                        |
| POST `/schedules/me/swap-requests/:requestId/withdraw`   | Requesting normal student     | Withdraws an open request.                                                                                                                        |
| GET `/schedules/me/swap-requests`                        | Normal student                | Own submitted requests and swaps completed by the viewer, with group schedules and statuses.                                                      |
| POST `/schedules/me/change-requests`                     | Advising student              | `courseId`, `componentType`, `currentSlotId`, optional `preferenceNote` (up to 2,000 characters).                                                 |
| GET `/schedules/me/change-requests`                      | Advising student              | Own requests, response/replacement details, deadline and availability.                                                                            |
| POST `/schedules/me/change-requests/:requestId/withdraw` | Requesting advising student   | Withdraws a pending request.                                                                                                                      |
| GET `/students/:studentId/schedule/change-requests`      | Advisor or Coordinator        | Student request history and pending requests.                                                                                                     |
| POST `/schedule-change-requests/:requestId/decision`     | Active Advisor or Coordinator | `status` (APPROVED or REJECTED), optional `response`, and `replacementSlotId` required for approval.                                              |

Swap statuses are OPEN, COMPLETED, WITHDRAWN and EXPIRED. There can be only one
OPEN request per student across terms, enforced by a partial unique index.
Expiry is materialized transactionally when swap context, lists, history,
submission or withdrawal are accessed; completion independently checks the
current term's deadline. Completing a request also withdraws any open request
belonging to the completing student, since its assignments are now stale.

Change-request statuses are PENDING, APPROVED, REJECTED and WITHDRAWN. Request
creation is allowed only before the advising deadline and while the completed
schedule is READY_FOR_STUDENT_REVIEW. Students cannot supply replacement slots
or staff responses when creating requests.

Offering copies explicitly whitelist course, instructor, eligible cohort and
slot structure fields. Copies reset assigned counts to zero; remaining capacity
is derived from maximum capacity. Scheduling continues to require published
offerings. Conflicts are returned after copying and calculated again when
opening an offering's details, so corrections clear the displayed flags.

## Tests

`npm test` at the repository root runs the existing Jest suite followed by the
real-database scheduling integration suite. `npm run test:scheduling` in
`backend` runs just the new suite. It uses an isolated WiredTiger replica set
through mongodb-memory-server, never the application database. On first run it
may download a MongoDB binary; an existing compatible binary can be selected
with `MONGOMS_SYSTEM_BINARY` and `MONGOMS_VERSION`.

The integration tests use Node's test runner, as does the existing extra-hours
suite. This avoids Jest VM/BSON metadata incompatibilities while testing actual
MongoDB transactions, unique indexes and competing concurrent completions.
