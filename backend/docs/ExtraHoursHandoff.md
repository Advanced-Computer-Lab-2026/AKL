# Shams and Omar: extra-hours handoff

Implemented from `requirements.xlsx`, Functional Requirements rows 85-99 (requirement IDs 82-88 and 90-97). The workbook itself is unchanged. Code follows the existing Express controller/service/validator structure and schema-first convention.

## What happens now

An advisor submits additional courses for a student's draft. The server checks published offerings, progression, prerequisites, probation and the hour cap, and calculates an itemized quote from catalogue hours and previous failed/unattended enrollments. A coordinator approves or rejects with a required note. Approval does not add courses. The student then pays from their wallet, uses Stripe's hosted sandbox, or explicitly confirms the next university installment. Only successful settlement adds courses to the draft. The student can inspect history and download the appropriate PDF. Reopening a processed advising schedule requires a reason, releases its seats, removes current in-progress enrollments, and hides the draft until review-ready again.

Wallet ledger, settlement, course activation, request history and audit entries commit in one MongoDB transaction. Concurrent retries cannot double-charge, double-refund or duplicate activated courses. Cancelling an approved request removes only the courses that settlement added; its paid/deferred charge remains until a coordinator or administrator reverses it from Finance. Paid reversals credit the wallet once, while deferred reversals remove the installment charge without wallet credit. Gateway callbacks verify signature and retrieve the session server-side. No card number, CVV or gateway password is accepted by our API. A captured payment that can no longer activate courses is credited to the wallet once with a retained refund record.

## Coverage

| Requirement | Implementation                                                                               |
| ----------- | -------------------------------------------------------------------------------------------- |
| 82          | Reasoned reopening, DRAFT visibility, seat/enrollment reconciliation, audit                  |
| 83          | Advisor submission, course/hour matching, probation, +3/34 caps, repeated/new pricing        |
| 84-87       | Coordinator list/detail/search, four filters, approve/reject with note                       |
| 88          | Student-owned approved quote with hours/rates/subtotals/total                                |
| 90-92       | Awaiting choice, wallet debit, hosted sandbox checkout, next-installment confirmation        |
| 93          | Retry rejected/expired checkout; recover ambiguous creation with the same idempotency key    |
| 94          | PDF paid receipt versus clearly labeled deferred confirmation                                |
| 95-97       | Decision/payment/attempt history, requester-only withdrawal before decision, student history |

Necessary supporting work: additive models/indexes and seed, coordinator graduation evidence and installment records, advising draft validation and processing, cancellation/refund support, and the advising-directory pending-request filter. Existing draft and mark-ready routes now use the transactional lifecycle service. Normal-student schedule assignment is unchanged.

## Run and demonstrate

From the repository root:

```powershell
npm run dev
```

Open **Extra hours** from the advisor, coordinator or advising-student sidebar. The basic UI is intentionally functional. It includes search/filtering, detail/history, payment actions, receipts, and staff student-workflow controls. Student workflow accepts the MongoDB student record ID shown in the existing student details URL.

Demo records were added to the configured Atlas database named `test`:

- Advisor: `hours.advisor@guc.edu.eg`
- Coordinator: `hours.coordinator@guc.edu.eg`
- Student: `hours.student@student.guc.edu.eg`, student ID `99-90001`, record ID `6af1a9c043ffd129b4f61c74`
- Second student for testing: `hours.other@student.guc.edu.eg`
- Password: the configured `SEED_PASSWORD`, otherwise the existing development default `Jadwal-Dev-2026!`. Existing accounts are never reset by this seed.
- Four base demo courses total 24 hours; the additional course has 3 hours and costs EGP 2,400. The demo wallet starts with EGP 10,000; a future installment is configured.

1. Advisor: load the demo student, select the additional course and submit.
2. Coordinator: open the request, add a note, approve.
3. Student: open it and pay from the wallet or confirm the installment. Download the receipt/confirmation.
4. Advisor: use the existing draft editor to assign the additional course's slot, mark ready, then process via Student workflow.
5. Reopen with a reason to edit again. Coordinator cancellation removes the extra schedule additions; then a coordinator or administrator opens Finance → Charges & Requests to refund a paid charge or remove a deferred charge. Reopen first if already processed.

To add demo data elsewhere or repeat safely:

```powershell
npm --prefix backend run seed:extra-hours
```

This is additive and refuses production or a database name without `test`. It does not run the older broad seed or overwrite existing schedules, accounts, balances or requests. The new collections are `extraHoursRequests`, `extraHoursSettlements`, `gatewayAttempts`, `advisingAssessments`, and `universityInstallments`.

## Gateway configuration and sandbox verification

The local ignored `backend/.env` now contains validated Jadwal sandbox credentials (`STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`). Live keys are rejected. On 2026-11-10, a real sandbox Checkout session was created through the backend service, expired through Stripe, and its signed callback was forwarded to the real Express handler. The handler retrieved the authoritative session and marked the payment CANCELLED. This used an isolated temporary MongoDB replica set, without changing project database records or charging money. Successful paid settlement remains covered by automated simulated-gateway tests; a completed hosted card payment has not yet been manually verified.

For local checkout, run `npm run stripe:listen` from `backend` and keep that terminal open. Once ready, start or restart the API in another terminal with `npm run dev`. The listener saves its signing secret to `.env` without displaying it and forwards `checkout.session.completed`, `checkout.session.expired`, and `checkout.session.async_payment_failed` to `/api/extra-hours/webhook` on the configured API port (default 5050). The student can also explicitly refresh payment status. The temporary smoke-test listener was stopped after verification.

Stripe CLI 1.55.9 is installed outside the repository at `ACL/.local-tools/stripe/stripe.exe`. The helper also supports a CLI on PATH or `STRIPE_CLI_PATH`. Other machines must supply their own sandbox credentials and install Stripe CLI. A deployed server needs a publicly reachable Stripe webhook endpoint and its own signing secret instead of local CLI forwarding.

API requests explicitly pin `2026-10-28.endive` and use `allowed_payment_method_types` for card-only checkout. The real sandbox test caught the removal of `payment_method_types` from the account's newer API version; this has been corrected using the [Stripe migration notes](https://docs.stripe.com/changelog/endive/2026-09-30/remove-payment-method-types-checkout-sessions) and [API versioning documentation](https://docs.stripe.com/api-versions).

Provider references: [Checkout Sessions](https://docs.stripe.com/api/checkout/sessions/create), [webhook signatures](https://docs.stripe.com/webhooks/signature), [fulfillment](https://docs.stripe.com/checkout/fulfillment).

## API

Authenticated base: `/api/extra-hours`. Standard `{success,data}` envelopes; lists also return `meta`.

| Method/path                            | Purpose                                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| GET /                                  | Paginated list; student ownership enforced                                                                       |
| POST /                                 | Advisor creates `{studentId,termId,entries,requestedHours,note?}`                                                |
| GET /:requestId                        | Request, settlement, gateway attempts, history                                                                   |
| POST /:requestId/decision              | Coordinator `{decision: APPROVED or REJECTED,note}`                                                              |
| POST /:requestId/withdraw              | Requesting advisor withdraws pending request                                                                     |
| POST /:requestId/settle                | Student `{method: WALLET or INSTALLMENT}`                                                                        |
| POST /:requestId/checkout              | Create/resume hosted sandbox session                                                                             |
| POST /attempts/:attemptId/refresh      | Verify actual gateway status                                                                                     |
| POST /attempts/:attemptId/cancel       | Expire unpaid hosted checkout                                                                                    |
| GET /:requestId/receipt                | Authenticated PDF download                                                                                       |
| POST /:requestId/cancel                | Coordinator cancels an approved request and removes its unapplied schedule additions `{note}`                    |
| POST /:requestId/reversal              | Coordinator or administrator refunds a paid charge or cancels a deferred charge for a cancelled request `{note}` |
| GET /students/:studentId/options       | Term, draft, allowance, offerings/slots, assessment, installments                                                |
| PUT /students/:studentId/assessment    | Coordinator `{termId,expectedGraduationDate,evidence}`                                                           |
| POST /students/:studentId/installments | Coordinator `{reference,dueDate}`                                                                                |
| POST /students/:studentId/process      | Process a valid review-ready schedule                                                                            |
| POST /students/:studentId/reopen       | Reopen processed schedule `{note}`                                                                               |
| GET /students/:studentId/validation    | Current blocking validation issue, if any                                                                        |

List filters: `studentId` (university ID), `requestedBy` (advisor record ID), `term`, `decision`, `settlementOption`, `settlementStatus`, `page`, `limit`.

## Decisions and integration boundaries

- Catalogue hours are lecture + tutorial + lab, following milestone-one schema decisions; the obsolete catalogue `creditHours` field is not restored.
- All hours of a requested additional course are priced at EGP 1,000/hour if failed/unattended previously, otherwise EGP 800/hour. Prices are snapshots, checked again at approval/payment.
- The within-one-year exception requires coordinator-maintained graduation evidence. A future graduation-plan feature can populate this record after approval. Without evidence the ordinary +3 limit applies.
- Semesters 1-2 have no allowance specified in the workbook. The API returns `ALLOWANCE_UNDEFINED` rather than inventing a number.
- The next installment must exist as an actual future OPEN record. No date/reference is fabricated by the payment service.
- Drafts do not reserve seats, preserving milestone-one behavior. Processing reserves seats transactionally; reopened schedules release them. Historic processed schedules use entry slots when the new reservation field is absent.
- This change does not implement the other owners' full mandatory-removal, bachelor-project, graduation-planning or slot-change request systems. If those systems land later, integrate their approvals/pending checks into `advisingLifecycle.service.js`. Current validation rejects missing mandatory courses and unresolved extra-hours requests; the validation endpoint currently reports the first blocking issue.
- No GitHub mutation, commit, push, pull request, or email was performed. Remote branch references were read: main matched the checkout; REPORTS contained documentation and frontendedit contained UI work.

## Verification

```powershell
npm --prefix backend test -- --runInBand
npm --prefix backend run test:extra-hours
npm --prefix frontend run build
```

The integration suite uses a disposable MongoDB replica set, never Atlas. It uses Node's native runner because the installed MongoDB driver has a metadata serialization incompatibility inside Jest's VM. Jest remains the runner for the existing mocked regression tests.

The first full run exposed stale catalogue/import/student-course fixtures after the existing hour-field migration. These fixtures now reflect the current schema. A real partial-update bug was fixed: omitted hour components no longer silently default to zero. Existing frontend offering code also referenced removed fields/incorrect component props; those build blockers were corrected.

New frontend files pass targeted ESLint. Full frontend lint still reports one pre-existing synchronous setState-in-effect issue in `NotificationsPage.tsx`; it is unrelated to this workflow. Production frontend build passes, with the existing large-chunk warning.

Database read-back confirmed 4 demo users, 5 demo courses, an EGP 10,000 wallet, 1 future installment, and all 5 new collections. The 14 isolated integration tests pass, including signed-callback recovery, compensating refunds after eligibility changes, and concurrent settlement/refund/seat allocation.

Final regression run: 34 suites passed, 696 tests passed, 0 failed. The 12 existing TODO tests remain unimplemented.
