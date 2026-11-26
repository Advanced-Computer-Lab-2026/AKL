# Ready-to-test scheduling demo (requirements 24 and 35-42)

The local `jadwal-test` database has been prepared. The existing MongoDB 8.2
Windows service now runs the single-node replica set `rs0`, enabling the
transactions required for atomic offering copies, swaps, and withdrawals. Its
original configuration was backed up to `.cache/mongod.cfg.before-rs0`; existing
databases were retained. See MongoDB's [conversion guide](https://www.mongodb.com/docs/manual/tutorial/convert-standalone-to-replica-set/).

Open `http://localhost:5173`. Existing account passwords were not changed; the
development seed default is `Jadwal-Dev-2026!`.

| Requirement | Ready-to-use scenario                                                                                                                                                                                                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 24          | Administrator `karim.adel@guc.edu.eg`: target **SPRING 2026-2027**, source **WINTER 2026-2027**. One target offering exists to demonstrate skipping; other courses copy as unpublished drafts. **SUMMER 2026-2027** already contains 13 unpublished offerings created during live verification. |
| 35          | `ziad.hossam@student.guc.edu.eg`: complete group 2 schedule; can submit a new request for group 1.                                                                                                                                                                                              |
| 36          | `adam.mostafa@student.guc.edu.eg`: eligible to see Omar's anonymous open request.                                                                                                                                                                                                               |
| 37          | Adam or Ziad can complete Omar's open request.                                                                                                                                                                                                                                                  |
| 38          | `omar.khaled@student.guc.edu.eg`: Open, Completed, Withdrawn, and Expired swap history.                                                                                                                                                                                                         |
| 39          | Omar's Open request can be withdrawn with confirmation.                                                                                                                                                                                                                                         |
| 40          | `yara.magdy@student.guc.edu.eg`: complete schedule Ready for Student Review; can submit a new slot-change request.                                                                                                                                                                              |
| 41          | `tamer.wael@student.guc.edu.eg`: Pending, Approved, Rejected, and Withdrawn requests, staff responses and an approved replacement.                                                                                                                                                              |
| 42          | Tamer's Pending request can be withdrawn with confirmation.                                                                                                                                                                                                                                     |

Advisor `nada.fawzy@guc.edu.eg` or Coordinator `mona.hassan@guc.edu.eg` can review
Tamer's pending request from the student's Schedule screen. A Friday afternoon
replacement lecture is available. Deadlines are set to the current term's end.

Reset the sample accounts/scenarios after testing, from the project root:

```powershell
npm.cmd --prefix backend run seed:scheduling-demo
```

The command refuses production environments and databases without `test` in their
name. It creates complete CS semester 3/5 groups and templates, assigns the demo
accounts, generates histories through existing services, and records generated
request IDs in `.cache/scheduling-demo.json` for replacement on the next run. It
resets these accounts' active requests and schedules; it does not wipe the database,
reset passwords, or overwrite copied target offerings. It also replaces the obsolete
pre-group schedule-template index with the indexes defined by the current model.

Live API verification on port 5050 covered all nine requirements: copying and
repeat-copy skipping, swap submission, anonymous eligibility, complete exchange,
history, both withdrawals, slot-change submission/history, ownership rejection,
and duplicate-withdrawal rejection. The sample scenarios were reset afterward.

Copy-form UI tests check the source/target payload and actionable configuration
errors. Unsupported standalone transactions now return HTTP 503 /
`TRANSACTIONS_UNAVAILABLE` instead of a generic HTTP 500. The latest focused checks
passed: 55 scheduling integration tests, 17 frontend tests, and the transaction
configuration regression test. Frontend build and lint passed.
