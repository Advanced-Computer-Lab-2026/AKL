# Draft Pseudo Schema: GUC Advising & Scheduling System (Sprint 1)

Stack: MongoDB Atlas + Mongoose. Scope: Functional Requirements, excel rows 2-47 (Sprint 1 only, 46 requirements).
Status: **DRAFT v3, awaiting review** (Job 1 of N). v3 fixes a dangling `assignedAdvisor` reference and two undocumented `schedules` refs found during a full connection audit (see reply notes) — changes before that are per the reviewer's inline notes and replies in Section 6.

---

## 0. Legend

```
COLLECTION name (Model)     a top-level MongoDB collection
TYPE Name                   an embedded sub-document type (no own collection, _id: false unless stated)
ENUM Name = A | B | C       a fixed set of string values

field  Type  [modifiers]    // comment

Types      String, Number, Boolean, Date, Decimal128, Mixed, ObjectId
ref        ObjectId -> collectionName        (a reference; the arrow is the relationship)
Type?      optional / nullable
[Type]     array of Type
= x        default value
```

Global conventions:

- Every COLLECTION has `_id: ObjectId` and Mongoose `timestamps` (`createdAt`, `updatedAt`) unless marked _immutable_.
- `createdBy` / `updatedBy` are `ObjectId -> users` audit fields, present on every collection that has them listed in Section 3. They're deliberately **not** itemised as their own rows in the Section 4 relationship summary (every collection would repeat the same `-> users` edge); a ref there is only broken out on its own row when it means something more specific than "who touched this last" (e.g. `schedules.readyForReviewBy`, `schedules.processedBy`).
- Derived values (remaining capacity, total credit hours, remaining courses, ...) are computed at read time, not stored, unless stated.
- "Student" in references always means a `users` document with `role = STUDENT`. To avoid confusion with the academic ID (`64-12345`), references are named `student`, and the academic ID is `studentProfile.studentId`.

---

## 1. Enums

```
ENUM Role                  = STUDENT | ADVISOR | COORDINATOR | ADMINISTRATOR
ENUM StudentType           = NORMAL | ADVISING
ENUM Faculty               = MET
ENUM Major                 = CS | DMET
ENUM AcademicStanding      = PROBATION | GOOD_ACADEMIC_STANDING
ENUM AdvisingStatus        = ACTIVE | REMOVED                       // advisor membership in the advising system
ENUM AdvisingReason        = PROBATION | FAILED_COURSES | UNATTENDED_COURSES | UNDECLARED_MAJOR | TRANSFER   // Req 1 login brief
ENUM Season                = WINTER | SPRING | SUMMER
ENUM CourseType            = CORE | ELECTIVE | HUMA
ENUM PublicationStatus     = PUBLISHED | UNPUBLISHED                // unpublished = draft / withdrawn
ENUM SlotType              = LECTURE | TUTORIAL | LAB
ENUM Day                   = SATURDAY | SUNDAY | MONDAY | TUESDAY | WEDNESDAY | THURSDAY
ENUM ScheduleType          = STANDARD | ADVISING
ENUM NormalWorkflowStatus  = SCHEDULE_ASSIGNED | SWAP_REQUEST_OPEN | SWAP_COMPLETED | SWAP_WITHDRAWN | SWAP_EXPIRED
ENUM AdvisingWorkflowStatus= NOT_STARTED | DRAFT | READY_FOR_STUDENT_REVIEW | CHANGE_REQUEST_PENDING
                           | PENDING_APPROVAL | AWAITING_PAYMENT_CHOICE | DEFERRED_TO_NEXT_INSTALLMENT
                           | READY_TO_PROCESS | PROCESSED | REOPENED
ENUM EnrollmentStatus      = IN_PROGRESS | PASSED | FAILED | UNATTENDED
ENUM ExamSitting           = REGULAR | FIRST_MAKEUP | SECOND_MAKEUP        // no MIDTERM/FINAL split or IMPROVEMENT value yet — see Q20
ENUM Grade                 = Ap | A | Am | Bp | B | Bm | Cp | C | Cm | Dp | D | Dm | F
                                 // Ap="A+", A="A", Am="A-", Bp="B+", B="B", Bm="B-", Cp="C+", C="C", Cm="C-",
                                 // Dp="D+", D="D", Dm="D-", F="F"  (GUC-style scale; exact cutoffs TBD)
ENUM PreferenceKind        = PREFERRED_DAY | AVOIDED_DAY | PREFERRED_TIME_RANGE | AVOIDED_TIME_RANGE
                           | PREFERRED_GROUP | DESIRED_DAY_OFF
ENUM WalletTxType          = REFUND_CREDIT | PAYMENT_DEBIT
ENUM RelatedModel          = REQUEST | PAYMENT | SCHEDULE | SWAP_REQUEST | SLOT_CHANGE_REQUEST
                           | EXTRA_HOURS_REQUEST | MANDATORY_REMOVAL_REQUEST | GRADUATION_PLAN
                           | EXIT_EXAM_REQUEST | FINANCIAL_REVERSAL_REQUEST | USER | TERM
ENUM NotificationType      = SWAP_REQUEST_OPEN | SWAP_COMPLETED
                           | ADVISING_SCHEDULE_READY_FOR_REVIEW | SLOT_CHANGE_DECIDED
                           | SCHEDULE_PROCESSED | SCHEDULE_REOPENED | EXTRA_HOURS_DECIDED
                           | PAYMENT_COMPLETED | CHARGE_DEFERRED | REFUND_ISSUED
                           | GRADUATION_PLAN_DECIDED | EXIT_EXAM_DECIDED
                           | ADVISOR_STUDENT_ASSIGNED | SLOT_CHANGE_SUBMITTED | SLOT_CHANGE_WITHDRAWN
                           | GRADUATION_PLAN_SUBMITTED | EXIT_EXAM_ACTION_REQUIRED
                           | MANDATORY_REMOVAL_ACTION_REQUIRED | EXTRA_HOURS_ACTION_REQUIRED
                           | FINANCIAL_REVERSAL_ACTION_REQUIRED | ADVISING_DEADLINE_REMINDER
ENUM EmailTemplate         = PASSWORD_RESET_OTP | ADVISOR_ADDED | ADVISOR_REMOVED
                           | PROBATION_TERMINATION_WARNING | CUSTOM
ENUM PendingRequestType     = MANDATORY_REMOVAL | EXTRA_HOURS | SLOT_CHANGE | GROUP_SWAP
                           | GRADUATION_PLAN | EXIT_EXAM | FINANCIAL_REVERSAL
ENUM BlockingParty          = STUDENT | ADVISOR | COORDINATOR | FINANCE | SYSTEM | NONE
```

---

## 2. Embedded types

```
TYPE StudentProfile                                   // embedded in users.studentProfile (role = STUDENT only)
  studentId              String  required unique(sparse)   // format XX-XXXX, regex ^\d{2}-\d{4,5}$  (see Q3)
  studentType            StudentType required
  faculty                Faculty = MET
  major                  Major required
  currentSemester        Number  required min 1 max 10
  academicStanding       AcademicStanding required
  gpa                    Number  min 0.7 max 5.0    // inverted scale: 0.7 = best, 5.0 = worst; GPA-to-grade mapping TBD, see Q21
  completedCreditHours   Number  = 0 min 0
  studyGroup             String  required           // e.g. "T5"; shown on the student dashboard (Req 1)
  advisingReason         AdvisingReason?            // required for ADVISING students, absent for NORMAL (enforced in a pre-validate hook)
  advisorHistory         [AdvisorAssignment]        // ADVISING students only; must be empty for NORMAL students
  consecutiveProbationSemesters Number = 0 min 0    // Req 118: count of consecutive semesters spent on probation
  lastProbationEvaluatedTerm ObjectId -> academicTerms ? // Req 118: last term evaluated for probation progression
  lastProbationWarningTerm   ObjectId -> academicTerms ? // Req 118: last term in which a termination warning email was sent
  bachelorProject            BachelorProject?            // Req 60: the term the student takes the bachelor project in (section 7.2)
  VIRTUAL currentAdvisor = advisorHistory.find(entry => entry.endedAt == null)?.advisor
                                 // NOT STORED — Mongoose virtual populate path; replaces the old stored `assignedAdvisor`
                                 // field. Exactly one advisorHistory entry should have endedAt == null at a time.

TYPE AdvisorAssignment                                // _id: false
  advisor                ObjectId -> users required
  assignedAt             Date    required
  assignedBy             ObjectId -> users required
  endedAt                Date?                      // null = current advisor
  endedBy                ObjectId -> users ?

TYPE AdvisorProfile                                   // embedded in users.advisorProfile (role = ADVISOR only)
  advisingStatus         AdvisingStatus required = ACTIVE
  addedAt                Date    required
  addedBy                ObjectId -> users required
  removedAt              Date?
  removedBy              ObjectId -> users ?

TYPE EligibleGroup                                    // embedded in courseOfferings.eligibleGroups
  major                  Major   required
  semester               Number  required min 1 max 10

TYPE ScheduleEntry                                    // embedded in groupSchedules.entries, scheduleTemplates.entries and schedules.entries
  offering               ObjectId -> courseOfferings required
  course                 ObjectId -> courses required      // denormalised to make course-code-set matching cheap
  lectureSlot            ObjectId -> slotGroups ?          // null when the course has no lecture
  tutorialSlot           ObjectId -> slotGroups ?
  labSlot                ObjectId -> slotGroups ?
  lectureSlot2           ObjectId -> slotGroups ?          // second slot of a type: one slot covers 2-3 weekly hours, so 4-5 hours = two slots
  tutorialSlot2          ObjectId -> slotGroups ?
  labSlot2               ObjectId -> slotGroups ?

TYPE PreferenceItem                                   // embedded in schedulingPreferences.items
  kind                   PreferenceKind required
  priority               Number  required min 1     // 1 = highest, unique within the document
  day                    Day?                       // PREFERRED_DAY / AVOIDED_DAY / DESIRED_DAY_OFF / *_TIME_RANGE
  startTime              String? "HH:mm"            // *_TIME_RANGE
  endTime                String? "HH:mm"            // *_TIME_RANGE
  course                 ObjectId -> courses ?      // PREFERRED_GROUP
  slotType               SlotType?                  // PREFERRED_GROUP
  groupNumber            Number?                    // PREFERRED_GROUP

TYPE ExamResult                                       // embedded in courseEnrollments.results
  sitting                ExamSitting required
  grade                  Grade   required           // fixed enum, see ENUM Grade in section 1
  gradePoints            Number  required
  passed                 Boolean required
  recordedAt             Date    required

TYPE ActorSnapshot                                    // embedded in activityLogs.actorSnapshot
  fullName               String  required
  email                  String  required
  role                   Role    required

TYPE RelatedEntity                                    // polymorphic pointer used by notifications & walletTransactions
  model                  RelatedModel required
  id                     ObjectId required
```

---

## 3. Collections

### 3.1 Identity & access

```
COLLECTION users (User)                               // Req 1, 4, 10, 11, 12, 14, 15, 50-54, 89
  email                  String  required unique lowercase
                                 // STUDENT -> *@student.guc.edu.eg ; ADVISOR/COORDINATOR/ADMINISTRATOR -> *@guc.edu.eg
  passwordHash           String  required select:false      // bcrypt; no sign-up, accounts are pre-seeded
  fullName               String  required
  role                   Role    required
  isActive               Boolean = true                      // only active accounts can log in
  studentProfile         StudentProfile?                     // present iff role = STUDENT (enforced in a pre-validate hook)
  advisorProfile         AdvisorProfile?                     // present iff role = ADVISOR (only allowed for ADVISOR, enforced in a pre-validate hook)
  // Role/domain rule is enforced in a pre-validate hook AND at login: exact domain after the last "@", trimmed and lowercased.
  INDEXES
    unique  { email }
    unique  { studentProfile.studentId } (sparse)
    text    { fullName, email, studentProfile.studentId }    // search by ID / name / email
    { role, isActive }
    { studentProfile.studentType, studentProfile.major, studentProfile.currentSemester }
    { studentProfile.academicStanding }
    { studentProfile.advisorHistory.advisor, studentProfile.advisorHistory.endedAt }
                                 // compound multikey index; query with $elemMatch{ advisor, endedAt: null } to find a
                                 // student's CURRENT advisor, and to answer "my assigned students" (Req 9, Req 38)
    { advisorProfile.advisingStatus }

COLLECTION passwordResetOtps (PasswordResetOtp)       // Req 2 (the OTP email itself is also logged in emailLogs, see Q2)
  user                   ObjectId -> users required
  otpHash                String  required                    // never store the raw OTP
  expiresAt              Date    required
  attempts               Number  = 0
  usedAt                 Date?
  INDEXES
    TTL     { expiresAt } expireAfterSeconds: 0
    { user, createdAt: -1 }

COLLECTION notifications (Notification)               // Req 5, 117, 119, 120, 121
  recipient              ObjectId -> users required
  type                   NotificationType required           // role- and studentType-scoped notification event
  title                  String  required
  message                String  required
  related                RelatedEntity?
  isRead                 Boolean = false
  dedupeKey              String? = null                      // optional idempotency key for scheduled reminders (Req 121)
  INDEXES
    { recipient, isRead, createdAt: -1 }
    unique  { dedupeKey } (partialFilterExpression: { dedupeKey: { $type: "string" } })

COLLECTION mailingLists (MailingList)                 // added per Q2 — not tied to one numbered requirement
  name                   String  required
  description            String?
  owner                  ObjectId -> users required          // the Advisor / Coordinator who created it
  members                [ObjectId -> users] required        // saved recipients, reused across multiple sends
  INDEXES
    { owner }

COLLECTION emailLogs (EmailLog)                       // Req 2, 13 + general capability added per Q2; append-only, immutable
  recipients             [ObjectId -> users] required        // resolved recipient users at send time
  toSnapshot             [String] required                   // resolved addresses at send time (survives a later email change)
  mailingList            ObjectId -> mailingLists ?          // set when sent via a saved mailing list
  subject                String  required
  template               String  required                    // e.g. PASSWORD_RESET_OTP, ADVISOR_ADDED, ADVISOR_REMOVED, CUSTOM
  relatedEntityType      String?                              // e.g. "passwordResetOtps", "users"
  relatedEntityId        ObjectId?
  sentBy                 ObjectId -> users ?                  // null for system-triggered emails (e.g. the OTP email)
  sentAt                 Date    required
  status                 String  required                    // SENT | FAILED
  INDEXES
    { sentBy, sentAt: -1 }
    { recipients, sentAt: -1 }
    { mailingList }

COLLECTION activityLogs (ActivityLog)                 // Req 10, 12, 14, 30 (append-only, immutable, never deleted)
  actor                  ObjectId -> users ?
  actorSnapshot          ActorSnapshot required              // survives advisor removal / account changes
  action                 String  required                    // e.g. ADVISOR_ADDED, ADVISOR_REMOVED, ADVISOR_ASSIGNED,
                                                             // ACCOUNT_DEACTIVATED, TEMPLATE_ASSIGNED, WORKFLOW_STATUS_CHANGED
  entityType             String  required                    // collection name the action touched
  entityId               ObjectId?
  student                ObjectId -> users ?                 // the student concerned, if any
  term                   ObjectId -> academicTerms ?
  details                Mixed?                              // before / after values
  INDEXES
    { student, term, createdAt: -1 }
    { entityType, entityId }
    { actor, createdAt: -1 }
```

### 3.2 Academic catalogue & terms

```
COLLECTION academicTerms (AcademicTerm)               // Req 16, 17
  academicYear           String  required                    // "2026-2027": two consecutive years joined by a hyphen (used in URL paths, so no slash)
  season                 Season  required
  termStart              Date    required
  termEnd                Date    required
  teachingStart          Date    required
  teachingEnd            Date    required
  advisingDeadline       Date    required                    // blocks advising-season actions after it
  swapDeadline           Date    required                    // normal-student whole-schedule-swap deadline
  createdBy              ObjectId -> users required
  updatedBy              ObjectId -> users ?
  INDEXES
    unique  { academicYear, season }
    { termStart }

COLLECTION courses (Course)                           // Req 18-21, 128 (also read by 54, 61)
  code                   String  required uppercase          // "CSEN 102", "CHEMP 102" — NOT globally unique: the same
                                                             // code can repeat across different majors / recommended
                                                             // semesters (Note 1)
  name                   String  required
  lectureHours           Number default 0 min 0     // weekly lecture hours
  tutorialHours          Number default 0 min 0     // weekly tutorial hours
  labHours               Number default 0 min 0     // weekly lab hours
  VIRTUAL totalHours = (lectureHours ?? 0) + (tutorialHours ?? 0) + (labHours ?? 0)
  courseType             CourseType required
  faculty                Faculty = MET
  majors                 [Major] required                    // [CS], [DMET] or [CS, DMET] for shared courses/electives
  recommendedSemester    Number  required min 1 max 10
  offeringSeasons        [Season] required                   // seasons normally offered — array vs a single Season: see Q18
  prerequisites          [ObjectId -> courses]               // 0..n
  isAvailable            Boolean = true                       // soft "delete": history must keep resolving the course
  createdBy              ObjectId -> users required
  updatedBy              ObjectId -> users ?
  INDEXES
    { code }                                                  // non-unique lookup (Note 1)
    unique  { code, majors, recommendedSemester }              // real dedup key — CSV import (Req 128) should match on this, see Q19
    { courseType, majors, recommendedSemester }
    { isAvailable }

COLLECTION instructors (Instructor)                   // Req 22 ("assigned instructor(s)")
  fullName               String  required
  email                  String?
  isActive               Boolean = true
  INDEXES
    { fullName }
```

### 3.3 Offerings & slots

```
COLLECTION courseOfferings (CourseOffering)           // Req 22, 27 (23, 25, 26 operate on it)
  course                 ObjectId -> courses required
  term                   ObjectId -> academicTerms required
  instructors            [ObjectId -> instructors]
  eligibleGroups         [EligibleGroup]                     // eligible major / semester groups
  publicationStatus      PublicationStatus = UNPUBLISHED     // who/when published isn't required by the system; use activityLogs if needed later
  createdBy              ObjectId -> users required
  updatedBy              ObjectId -> users ?
  INDEXES
    unique  { course, term }
    { term, publicationStatus }

COLLECTION slotGroups (SlotGroup)                     // Req 22, 25, 26 (lecture / tutorial / lab groups)
  offering               ObjectId -> courseOfferings required
  term                   ObjectId -> academicTerms required  // denormalised: room / time clash checks are per term
  type                   SlotType required
  groupNumber            Number  required
  day                    Day     required
  startTime              String  required "HH:mm"
  endTime                String  required "HH:mm"            // > startTime
  room                   String  required
  maxCapacity            Number  required min 1
  assignedCount          Number  = 0 min 0                   // atomic $inc when a schedule takes / releases the slot
  VIRTUAL remainingCapacity = maxCapacity - assignedCount    // system-calculated, not stored
  RULES  maxCapacity >= assignedCount ; no delete while assignedCount > 0
  INDEXES
    unique  { offering, type, groupNumber }
    { term, room, day, startTime }
    { offering }
```

### 3.4 Schedules

```
COLLECTION groupSchedules (GroupSchedule)             // Req 28, 29 (the lectures shared by a whole study group)
  term                   ObjectId -> academicTerms required
  major                  Major   required
  semester               Number  required min 1 max 10
  groupNumber            Number  required                    // the "study group" / group number students swap between
  entries                [ScheduleEntry] required            // lectureSlot ONLY; tutorialSlot / labSlot are never set here
  createdBy              ObjectId -> users required
  updatedBy              ObjectId -> users ?
  RULES  no clash between the lecture slots
         locked (409) once the group has templates, because templates hold a copy of its lectures
         tutorials / labs of the group are DERIVED from its templates (coordinator overview, swap comparison Req 34), never stored here
  INDEXES
    unique  { term, major, semester, groupNumber }

COLLECTION scheduleTemplates (ScheduleTemplate)       // Req 28, 29 (many per group schedule, e.g. one per tutorial)
  term                   ObjectId -> academicTerms required  // denormalised from the group schedule
  groupSchedule          ObjectId -> groupSchedules required
  templateIdentifier     String  required                    // e.g. the tutorial number "1"
  entries                [ScheduleEntry] required            // lectureSlot copied from the group schedule (read-only); tutorialSlot / labSlot chosen per template
  publicationStatus      PublicationStatus = UNPUBLISHED     // only PUBLISHED templates create processed schedules
  createdBy              ObjectId -> users required
  updatedBy              ObjectId -> users ?
  RULES  entries cover exactly the group schedule's offerings; no clash between lecture, tutorial and lab slots
  INDEXES
    unique  { groupSchedule, templateIdentifier }
    { term, publicationStatus }
    { "entries.course" }                                     // course-set matching for swap eligibility (Req 34)

COLLECTION schedules (Schedule)                       // Req 6, 30, 31 (read by 4, 32, 33, 34, 49, 52, 53)
  student                ObjectId -> users required
  term                   ObjectId -> academicTerms required
  scheduleType           ScheduleType required               // STANDARD (normal students) | ADVISING
  template               ObjectId -> scheduleTemplates ?     // STANDARD only: the assigned template (this IS the student's processed schedule)
  groupNumber            Number?                             // STANDARD only: denormalised group number of the template's group schedule
  entries                [ScheduleEntry]                     // copied (snapshot) from the template / built as the draft
  workflowStatus         String  required                    // NormalWorkflowStatus if STANDARD, AdvisingWorkflowStatus if ADVISING
  statusUpdatedAt        Date    required                    // "last update time" in the student lists; set automatically when the schedule is created or workflowStatus changes
                                 // The "blocking step" (what the workflow is waiting for) is NOT stored: derived from workflowStatus (see Q7)
  readyForReviewAt       Date?
  readyForReviewBy       ObjectId -> users ?
  processedAt            Date?
  processedBy            ObjectId -> users ?
  createdBy              ObjectId -> users ?
  updatedBy              ObjectId -> users ?
  RULES  status is system-calculated from completed workflow actions, never manually overwritten
         ADVISING draft is hidden from the student until workflowStatus >= READY_FOR_STUDENT_REVIEW
  INDEXES
    unique  { student, term }
    { term, scheduleType, workflowStatus }
    { term, template }
    { "entries.course" }

COLLECTION mandatoryRemovalRequests (MandatoryRemovalRequest)   // an advisor's request to drop a course from an advising student's mandatory courses
  student                ObjectId -> users required
  term                   ObjectId -> academicTerms required
  course                 ObjectId -> courses required
  reason                 MandatoryRemovalReason required     // MAKEUP_ELIGIBILITY | DEFERRAL_OVER_157_HOURS | DEFERRAL_RESTRICTED_PAIR
  note                   String?                             // max 1000
  status                 RequestStatus required              // PENDING -> APPROVED | REJECTED, decided by a coordinator
  statusUpdatedAt        Date    required                    // set on creation and on every decision
  requestedBy            ObjectId -> users required
  responseNote           String?                             // coordinator's note on the decision, max 1000
  decidedBy              ObjectId -> users ?
  decidedAt              Date?
  RULES  MAKEUP_ELIGIBILITY   latest attempt FAILED; valid while the first makeup is untaken, or after it when the student has 1-2 failed courses and has not sat the second makeup
         DEFERRAL_OVER_157_HOURS      student's completedCreditHours > 157
         DEFERRAL_RESTRICTED_PAIR     another mandatory or drafted course shares the course's subject prefix (e.g. two MATH, two CSEN, two PHYS)
         only an APPROVED request removes the course from the mandatory list (services/mandatoryCourses.service.js)
         and from the student's unprocessed ADVISING draft (pulled from entries on approval)
  INDEXES
    { student, term, course }
    { term, status }

COLLECTION schedulingPreferences (SchedulingPreference)   // Req 57, 58
  student                ObjectId -> users required          // ADVISING students only
  term                   ObjectId -> academicTerms required
  items                  [PreferenceItem]                    // ranked by PreferenceItem.priority
  note                   String?
  submittedAt            Date    required                    // first submission; updatedAt = latest update
  INDEXES
    unique  { student, term }
```

### 3.5 Academic history

```
COLLECTION courseEnrollments (CourseEnrollment)       // Req 54, 55 (read by 56, 61)
  student                ObjectId -> users required
  course                 ObjectId -> courses required
  term                   ObjectId -> academicTerms required  // gives academic year + season for the transcript
  status                 EnrollmentStatus required
  creditHours            Number  required                    // snapshot of course credit hours at the time
  results                [ExamResult]                        // regular + first / second makeup outcomes
  RULES  remaining courses = curriculum courses - (PASSED + IN_PROGRESS); failed + unattended = mandatory candidates
  INDEXES
    unique  { student, course, term }
    { student, status }
    { student, term }
```

### 3.6 Wallet

```
COLLECTION wallets (Wallet)                           // Req 89
  student                ObjectId -> users required unique   // ADVISING students only, one wallet each
  balance                Decimal128 required = 0
  currency               String  = "EGP"
  INDEXES
    unique  { student }

COLLECTION walletTransactions (WalletTransaction)     // Req 89 (immutable, createdAt only)
  wallet                 ObjectId -> wallets required
  student                ObjectId -> users required          // denormalised for history queries
  type                   WalletTxType required
  amount                 Decimal128 required                 // > 0; the sign comes from `type`
  balanceAfter           Decimal128 required                 // "resulting balance"
  related                RelatedEntity?                      // related request or payment (later sprints)
  INDEXES
    { student, createdAt: -1 }
    { wallet, createdAt: -1 }
```

---

## 4. Relationship summary (input for the draw.io job)

| From                  | Field                                | To                                     | Cardinality   | Kind             |
| --------------------- | ------------------------------------ | -------------------------------------- | ------------- | ---------------- |
| users                 | studentProfile                       | StudentProfile                         | 1 : 0..1      | embedded         |
| users                 | advisorProfile                       | AdvisorProfile                         | 1 : 0..1      | embedded         |
| StudentProfile        | advisorHistory                       | AdvisorAssignment                      | 1 : 0..n      | embedded         |
| StudentProfile        | currentAdvisor (virtual)             | users                                  | n : 0..1      | virtual ref      |
| AdvisorAssignment     | advisor / assignedBy                 | users                                  | n : 1         | ref              |
| AdvisorAssignment     | endedBy                              | users                                  | n : 0..1      | ref              |
| AdvisorProfile        | addedBy                              | users                                  | n : 1         | ref              |
| AdvisorProfile        | removedBy                            | users                                  | n : 0..1      | ref              |
| passwordResetOtps     | user                                 | users                                  | n : 1         | ref              |
| notifications         | recipient                            | users                                  | n : 1         | ref              |
| notifications         | related                              | (polymorphic REQUEST / PAYMENT, later) | n : 0..1      | embedded pointer |
| activityLogs          | actor / student                      | users                                  | n : 0..1      | ref              |
| activityLogs          | term                                 | academicTerms                          | n : 0..1      | ref              |
| activityLogs          | actorSnapshot                        | ActorSnapshot                          | 1 : 1         | embedded         |
| mailingLists          | owner                                | users                                  | n : 1         | ref              |
| mailingLists          | members                              | users                                  | n : m         | ref array        |
| emailLogs             | recipients                           | users                                  | n : m         | ref array        |
| emailLogs             | mailingList                          | mailingLists                           | n : 0..1      | ref              |
| emailLogs             | sentBy                               | users                                  | n : 0..1      | ref              |
| courses               | prerequisites                        | courses                                | n : m (self)  | ref array        |
| courseOfferings       | course                               | courses                                | n : 1         | ref              |
| courseOfferings       | term                                 | academicTerms                          | n : 1         | ref              |
| courseOfferings       | instructors                          | instructors                            | n : m         | ref array        |
| courseOfferings       | eligibleGroups                       | EligibleGroup                          | 1 : 0..n      | embedded         |
| slotGroups            | offering                             | courseOfferings                        | n : 1         | ref              |
| slotGroups            | term                                 | academicTerms                          | n : 1         | ref              |
| groupSchedules        | term                                 | academicTerms                          | n : 1         | ref              |
| groupSchedules        | entries                              | ScheduleEntry                          | 1 : 1..n      | embedded         |
| scheduleTemplates     | term                                 | academicTerms                          | n : 1         | ref              |
| scheduleTemplates     | groupSchedule                        | groupSchedules                         | n : 1         | ref              |
| scheduleTemplates     | entries                              | ScheduleEntry                          | 1 : 1..n      | embedded         |
| schedules             | student                              | users                                  | n : 1         | ref              |
| schedules             | term                                 | academicTerms                          | n : 1         | ref              |
| schedules             | template                             | scheduleTemplates                      | n : 0..1      | ref              |
| schedules             | readyForReviewBy                     | users                                  | n : 0..1      | ref              |
| schedules             | processedBy                          | users                                  | n : 0..1      | ref              |
| schedules             | entries                              | ScheduleEntry                          | 1 : 0..n      | embedded         |
| ScheduleEntry         | offering                             | courseOfferings                        | n : 1         | ref              |
| ScheduleEntry         | course                               | courses                                | n : 1         | ref              |
| ScheduleEntry         | lectureSlot / tutorialSlot / labSlot | slotGroups                             | n : 0..1 each | ref              |
| schedulingPreferences | student                              | users                                  | n : 1         | ref              |
| schedulingPreferences | term                                 | academicTerms                          | n : 1         | ref              |
| schedulingPreferences | items                                | PreferenceItem                         | 1 : 0..n      | embedded         |
| PreferenceItem        | course                               | courses                                | n : 0..1      | ref              |
| courseEnrollments     | student                              | users                                  | n : 1         | ref              |
| courseEnrollments     | course                               | courses                                | n : 1         | ref              |
| courseEnrollments     | term                                 | academicTerms                          | n : 1         | ref              |
| courseEnrollments     | results                              | ExamResult                             | 1 : 0..n      | embedded         |
| wallets               | student                              | users                                  | 1 : 1         | ref              |
| walletTransactions    | wallet                               | wallets                                | n : 1         | ref              |
| walletTransactions    | student                              | users                                  | n : 1         | ref              |
| walletTransactions    | related                              | (polymorphic REQUEST / PAYMENT, later) | n : 0..1      | embedded pointer |

---

## 5. Requirement decision log (every Sprint 1 requirement, in sheet order)

"YES" = new data must be stored and retrieved later, so the schema was created or updated. "NO" = nothing new to store (skipped); the reason and where the data already lives is given.

| Row | Needs data? | Decision / where it lives                                                                                                                                                                                                                                                                                                                                                                 |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2   | YES         | `users`: email, fullName, passwordHash, role, isActive. Domain-by-role rule and active check are validations.                                                                                                                                                                                                                                                                             |
| 3   | YES         | `passwordResetOtps` (hashed OTP, TTL expiry, attempts, usedAt) + an `emailLogs` entry for the OTP email (see Q2).                                                                                                                                                                                                                                                                         |
| 4   | NO          | Stateless JWT logout, nothing to store (see Q1).                                                                                                                                                                                                                                                                                                                                          |
| 5   | YES         | `users` + `studentProfile` (studentId, type, major, semester, standing). Schedule status is read from `schedules`.                                                                                                                                                                                                                                                                        |
| 6   | YES         | `notifications` (recipient, isRead).                                                                                                                                                                                                                                                                                                                                                      |
| 7   | YES         | `schedules.workflowStatus` `schedules.statusUpdatedAt`. The blocking step is derived from `workflowStatus` (plus the current advisor for NOT_STARTED), not stored. List = students LEFT JOIN schedules for the term. Indexes added.                                                                                                                                                       |
| 8   | NO          | Search only. Covered by the text index and studentId / email indexes on `users`.                                                                                                                                                                                                                                                                                                          |
| 9   | NO          | Filter only. All filter fields already exist (`studentProfile.*`, `schedules.*`, `users.isActive`); indexes added.                                                                                                                                                                                                                                                                        |
| 10  | NO          | Selection / navigation only.                                                                                                                                                                                                                                                                                                                                                              |
| 11  | YES         | `users.isActive` (no deletion of history). Change recorded in `activityLogs` (whether this is actually needed is open — see Q16).                                                                                                                                                                                                                                                         |
| 12  | YES         | `users.advisorProfile` (advisingStatus ACTIVE, addedAt, addedBy). Whether the notification email should name the actor is open — see Q17.                                                                                                                                                                                                                                                 |
| 13  | YES         | `advisorProfile.advisingStatus = REMOVED`, removedAt/By. Past actions stay in `activityLogs` through `actorSnapshot`.                                                                                                                                                                                                                                                                     |
| 14  | YES         | An `emailLogs` entry is created for the notification email (template `ADVISOR_ADDED`/`ADVISOR_REMOVED`), alongside the `activityLogs` entry from Req 11/12 (see Q2). Note: the "Depends on" cell for this row was auto-converted to a date (12 Nov 2026) by Excel and probably means "11, 12".                                                                                            |
| 15  | YES         | `studentProfile.advisorHistory`; event in `activityLogs`.                                                                                                                                                                                                                                                                                                                                 |
| 16  | NO          | Read only (`studentProfile.currentAdvisor` virtual — the open `advisorHistory` entry).                                                                                                                                                                                                                                                                                                    |
| 17  | YES         | `academicTerms` with all dates and deadlines.                                                                                                                                                                                                                                                                                                                                             |
| 18  | YES         | Same collection (update); `updatedBy`.                                                                                                                                                                                                                                                                                                                                                    |
| 19  | YES         | `courses` (code, name, lectureHours, tutorialHours, labHours, type, faculty/majors, recommendedSemester, offeringSeasons, prerequisites). `totalHours` is derived from the three component-hour fields. `creditHours` is not stored on catalogue courses. `contactHours` removed per Note 4. Whether `offeringSeasons` should be a single `Season` instead of an array is open — see Q18. |
| 20  | NO          | Read only.                                                                                                                                                                                                                                                                                                                                                                                |
| 21  | NO          | Update of `courses` from line 19, no new fields.                                                                                                                                                                                                                                                                                                                                          |
| 22  | YES         | Added `courses.isAvailable` (soft "delete") so enrollments, offerings and prerequisites keep resolving.                                                                                                                                                                                                                                                                                   |
| 23  | YES         | `courseOfferings`, `slotGroups`, `instructors`.                                                                                                                                                                                                                                                                                                                                           |
| 24  | NO          | Read only.                                                                                                                                                                                                                                                                                                                                                                                |
| 25  | NO          | Update of `courseOfferings` / `slotGroups`; rules (no clash, capacity >= assignedCount) are validations.                                                                                                                                                                                                                                                                                  |
| 26  | NO          | Delete guarded by `slotGroups.assignedCount` / schedule references.                                                                                                                                                                                                                                                                                                                       |
| 27  | YES         | `courseOfferings.publicationStatus`. `publishedAt`/`publishedBy` dropped — not required by the system.                                                                                                                                                                                                                                                                                    |
| 28  | YES         | `groupSchedules` (term, major, semester, groupNumber, lecture entries) + `scheduleTemplates` (term, groupSchedule, templateIdentifier, entries, publicationStatus).                                                                                                                                                                                                                       |
| 29  | NO          | Update of `groupSchedules` / `scheduleTemplates`.                                                                                                                                                                                                                                                                                                                                         |
| 30  | YES         | `schedules` (template, groupNumber, entries copied from the published template, status SCHEDULE_ASSIGNED); event in `activityLogs`.                                                                                                                                                                                                                                                       |
| 31  | YES         | `schedules.entries` + `workflowStatus` (drives the draft visibility rules) + `readyForReviewAt/By`, `processedAt/By`. Times and rooms come from `slotGroups`.                                                                                                                                                                                                                             |
| 32  | NO          | Derived from `schedules.entries` -> `courses.totalCreditHours`. Total credit hours are computed by summing all lecture, tutorial, and lab credit-hour values.                                                                                                                                                                                                                             |
| 33  | NO          | Derived from `schedules.entries` -> `slotGroups`.                                                                                                                                                                                                                                                                                                                                         |
| 34  | NO          | Derived: templates of the same term whose `entries.course` set equals the student's. Multikey index added.                                                                                                                                                                                                                                                                                |
| 35  | NO          | Download / print only.                                                                                                                                                                                                                                                                                                                                                                    |
| 36  | NO          | List of advising students; already covered by `users` + `schedules`.                                                                                                                                                                                                                                                                                                                      |
| 37  | NO          | Search only; text index.                                                                                                                                                                                                                                                                                                                                                                  |
| 38  | YES         | Added `studentProfile.advisingReason`. Pending-request-type filter depends on the requests collection of a later sprint (see Q7).                                                                                                                                                                                                                                                         |
| 39  | NO          | Selection / navigation only.                                                                                                                                                                                                                                                                                                                                                              |
| 40  | YES         | `courseEnrollments` (+ `studentProfile.gpa`, `completedCreditHours`). Remaining courses are derived.                                                                                                                                                                                                                                                                                      |
| 41  | NO          | `courseEnrollments.results` grouped by `term.academicYear` and sitting.                                                                                                                                                                                                                                                                                                                   |
| 42  | NO          | PDF generated on the fly from the transcript data.                                                                                                                                                                                                                                                                                                                                        |
| 43  | YES         | `schedulingPreferences` with ranked `items`. _(noted: yes, this structure is intentionally flexible/complex — it's what the preference combinations in Req 57 need.)_                                                                                                                                                                                                                     |
| 44  | NO          | Read only (`items`, `priority`, `updatedAt`).                                                                                                                                                                                                                                                                                                                                             |
| 45  | NO          | Derived: `courseEnrollments.status IN (FAILED, UNATTENDED)`.                                                                                                                                                                                                                                                                                                                              |
| 46  | YES         | `wallets` + `walletTransactions`.                                                                                                                                                                                                                                                                                                                                                         |
| 47  | NO          | Bulk upsert into `courses`; matching key is no longer `code` alone now that it isn't unique (Note 1) — see Q19. Validation errors are shown at import time and not persisted (see Q10).                                                                                                                                                                                                   |

_Additional capability, not tied to one numbered requirement (added per Q2 reply): `mailingLists` and `emailLogs` let an Advisor/Coordinator send an email to many recipients at once without retyping addresses each time, and keep a record of every email the system sends._

---

## 6. Assumptions & open questions (please confirm)

"Resolved" = confirmed or already acted on below; nothing more needed unless you disagree. "Open" = still needs your answer before it can be locked in.

| #   | Status   | Topic                                        | Details                                                                                                                                                                                                                                                                                                                                    |
| --- | -------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1  | Resolved | Logout (Req 3)                               | Stateless JWT: the client discards the token, nothing stored. Alternative: a `refreshTokens` / token-denylist collection if the server must invalidate sessions.                                                                                                                                                                           |
| Q2  | Resolved | Emails (Req 2, 13)                           | Added `emailLogs` (every system email: OTP resets, advisor add/remove notices, ad-hoc advisor messages) and `mailingLists` (named, reusable recipient groups owned by an Advisor/Coordinator) so an Advisor can message many students at once without retyping addresses. See Section 3.1.                                                 |
| Q3  | Resolved | Student ID format                            | The sheet says `XX-XXXX` but the example `64-12345` has 5 digits, so I used `^\d{2}-\d{4,5}$`.                                                                                                                                                                                                                                             |
| Q4  | Resolved | Course hours                                 | Course hours are represented by separate scalar `courses.lectureHours`, `courses.tutorialHours`, and `courses.labHours` fields from the curriculum. `totalHours` is derived by summing them; catalogue `creditHours` is not stored.                                                                                                        |
| Q5  | Resolved | Advisor add / remove (Req 11, 12)            | An advisor's `users` account already exists (`@guc.edu.eg`, `role = ADVISOR`); "adding" activates `advisorProfile`, "removing" sets it to REMOVED. A removed advisor stays referenced on their old students until reassigned.                                                                                                              |
| Q6  | Resolved | Instructors                                  | The sheet gives no instructor data, so `instructors` is a minimal collection (name, optional email) managed together with offerings.                                                                                                                                                                                                       |
| Q7  | Resolved | Unknown value lists                          | `advisingReason` now uses the `AdvisingReason` enum (values from the Req 1 login brief). `blockingStep` is resolved as derived from `workflowStatus` (plus the current advisor for NOT_STARTED), not stored: see `backend/src/utils/blockingStep.js`. The "pending-request type" filter needs the requests collection from a later sprint. |
| Q8  | **Open** | Normal students with no group                | No `schedules` document exists until a group is assigned; the UI shows "no schedule". Advising students get a `NOT_STARTED` document per term. Please confirm or correct this.                                                                                                                                                             |
| Q9  | Resolved | Grades                                       | `grade` is now the fixed `Grade` enum (`Ap`, `A`, `Am`, ... `F`) instead of a free string, per your instruction. `gradePoints` stays a plain number; the points-per-letter mapping isn't defined yet. Still assuming `IN_PROGRESS` enrollments are created when a schedule is processed or imported with seed data.                        |
| Q10 | Resolved | CSV import                                   | Only the resulting course rows are stored, no import-batch history. Approach confirmed — but see Q19: the matching key changes now that `code` alone isn't unique.                                                                                                                                                                         |
| Q11 | **Open** | Evaluation DB wording                        | "Study group (1st, 2nd... semester)" is mapped to `currentSemester`, and "enrollment status (active/inactive)" to `users.isActive`. Please confirm or correct this.                                                                                                                                                                        |
| Q12 | Resolved | Electives                                    | The curriculum has placeholder "Elective I / II" rows; each real elective is a normal `courses` document. The rule "how many electives remain" is not modelled yet.                                                                                                                                                                        |
| Q13 | Resolved | Days / times                                 | Week is Saturday to Thursday; times stored as zero-padded `"HH:mm"` strings; `groupNumber` is numeric.                                                                                                                                                                                                                                     |
| Q14 | Resolved | Slots as a separate collection               | `slotGroups` is its own collection (not embedded in offerings) because capacity counters are updated atomically, schedules reference individual slots, and room clashes are checked across offerings.                                                                                                                                      |
| Q15 | Resolved | Profiles inside `users`                      | Student / advisor data is embedded in `users` (Mongoose discriminators or optional subdocuments) so search, filter and profile view are single-collection reads.                                                                                                                                                                           |
| Q16 | **Open** | Logging simple activation (Req 10)           | Does flipping `users.isActive` really need an `activityLogs` entry, or is the field plus its own `updatedAt` enough? Raised against Req 11's decision-log row.                                                                                                                                                                             |
| Q17 | **Open** | Naming the actor in emails (Req 12)          | Should the advisor-added/removed notification email (Req 13, now logged in `emailLogs`) say _who_ performed the action, using `advisorProfile.addedBy`/`removedBy`? Raised against Req 12's decision-log row.                                                                                                                              |
| Q18 | **Open** | `offeringSeasons`: array or single?          | The requirement text says singular "offering season", but a real course could plausibly run in more than one season (e.g. Winter and Summer), so `courses.offeringSeasons` is currently `[Season]`. Should it be a single `Season` instead?                                                                                                |
| Q19 | **Open** | CSV import matching key (Req 128)            | Now that `code` alone isn't unique (Note 1), what should "existing course code is updated, no duplicates created" match on — `{code, majors, recommendedSemester}` (the new unique index), an explicit ID column in the CSV, or something else?                                                                                            |
| Q20 | **Open** | `ExamSitting` enum                           | Currently `REGULAR \| FIRST_MAKEUP \| SECOND_MAKEUP` — no separate MIDTERM/FINAL split, and no IMPROVEMENT sitting. Please clarify what sittings the transcript (Req 55) actually needs to record.                                                                                                                                         |
| Q21 | **Open** | GPA-to-grade mapping                         | Deferred by you on purpose ("will be discussed later") — no schema impact yet beyond the 0.7-5.0 inverted range now on `studentProfile.gpa`. Listed here only so it isn't lost.                                                                                                                                                            |
| Q22 | **Open** | Stray `TODO TOCHANGE TOALTER WARNING` marker | The previous file had this line sitting directly above `activityLogs`, outside the documented green/red annotation scheme, with no further detail. I left `activityLogs` unchanged — what specifically needs to change there?                                                                                                              |

## 7. Sprint 2: extra hours and advising lifecycle (Req 82-88, 90-97)

All additions below are additive; existing documents remain valid. Money in these new collections is integer EGP piastres (`amountCents`), converted to Decimal128 by the existing wallet service. Course hours remain lectureHours + tutorialHours + labHours.

- `extraHoursRequests` / ExtraHoursRequest: student, term, schedule, requestedBy (refs); entries (ScheduleEntry[]); items (course ref, code, name, hours, repeated, rateCents, amountCents); requestedHours; standardAllowance; graduatingWithinYear; totalHours; amountCents; decision (PENDING/APPROVED/REJECTED/WITHDRAWN/CANCELLED); settlementOption (NONE/WALLET/GATEWAY/INSTALLMENT); settlementStatus (NOT_APPLICABLE/AWAITING_PAYMENT_CHOICE/PROCESSING/PAID/DEFERRED/FAILED/CANCELLED/REFUNDED); decisionBy, responseNote, activatedAt; history [{actor ref, action, note, at}]; timestamps, optimistic concurrency. Indexes student+term+createdAt, requestedBy+decision, decision+settlementOption+settlementStatus. A unique partial student+term index where `open=true` serializes outstanding requests; open is false on withdrawal/rejection/cancellation/settlement. Eligibility is recalculated at approval and settlement. No submitted price or client-supplied eligibility is trusted.
- `advisingAssessments` / AdvisingAssessment: student+term unique refs, expectedGraduationDate (optional), evidence (required text), updatedBy, timestamps. Coordinator-maintained evidence is required to use the within-one-year exception; absent evidence means the ordinary +3 limit. Standard allowance is derived from semester (3-4:34, 5-6:30, 7:28, 8-10:24). Semesters 1-2 have no specified allowance and return an explicit configuration error. Probation includes standing PROBATION or GPA >=3.70, allowance ceil(standard\*0.75), no extra hours.
- `universityInstallments` / UniversityInstallment: student ref, reference unique string, dueDate, status OPEN/CLOSED, timestamps. The next installment is the earliest future OPEN one for that student; no invented billing date. Coordinator manages these records.
- `extraHoursSettlements` / ExtraHoursSettlement: request unique ref, student ref, method, status, amountCents, reference unique, installment ref (optional), installmentReference/dueDate snapshots, walletTransaction ref (optional), settledAt, reversedAt, timestamps. PAID receipts and DEFERRED confirmations are distinct. Outstanding deferred charges are these records with method INSTALLMENT and status DEFERRED.
- `gatewayAttempts` / GatewayAttempt: request ref, student ref, reference unique, sessionId sparse unique, checkoutUrl, status PROCESSING/PAID/FAILED/CANCELLED, amountCents, failureReason, timestamps. Stripe hosted Checkout in test mode only; store no card data. Server retrieval/signed webhook verifies session identity, amount and currency. One active attempt per request; pending attempts block alternative settlement. Failed/expired attempts can be retried. External calls use stable attempt-based idempotency keys, outside MongoDB transactions.
- `schedules.extraHoursRevision` optional number default 0 is a concurrency fence shared by draft edits, requests, approval, settlement, process and reopen. `reservedSlots` (ObjectId refs SlotGroup[], default []) records seats held by this advising workflow. Reopening releases held seats atomically, removes current IN_PROGRESS enrollments, returns DRAFT and clears review/processing timestamps; historical grades and audit logs remain intact.
- Existing ActivityLog records every request transition, processing and reopening inside the same transaction. Request history preserves coordinator decisions and all settlement/reversal states. Wallet service accepts an optional transaction session so ledger writes, activation and settlement commit together.

Settlement adds the approved entries to an unprocessed schedule only once. Subsequent draft writes must retain active paid/deferred additions until cancellation. Approval alone never adds entries. Processing validates mandatory courses, prerequisites, published/eligible offerings, hours, slots, conflicts and capacity, and blocks unresolved extra-hours requests. Reservations and enrollment creation are atomic. Cancellation is coordinator-only and requires a reason and an unprocessed schedule (reopen first); it removes only schedule additions introduced by that settlement and marks the request cancelled. A coordinator or administrator then reverses the charge from Finance: paid charges refund once to the wallet, while deferred charges are removed without wallet credit. Reversal history is retained. No email is sent by these flows.

Graduation planning is owned by a separate feature; the coordinator assessment is an explicit integration record, not a guess from semester or GPA. New APIs use existing `/api` prefix.

### 7.1 Slot-change requests (Req 40-42 student side, Req 43-48 staff side)

- `SlotChangeStatus` enum: `PENDING | APPROVED | REJECTED | WITHDRAWN`.
- `slotChangeRequests` / SlotChangeRequest: an advising student's request to change ONE assigned lecture, tutorial or lab slot of the ready-for-review schedule.
  - `student`: `ObjectId -> users` (required), `term`: `ObjectId -> academicTerms` (required), `schedule`: `ObjectId -> schedules` (required)
  - `course`: `ObjectId -> courses` (required), `offering`: `ObjectId -> courseOfferings` (required), `slotType`: `SlotType` (required, the component)
  - `currentSlot`: `ObjectId -> slotGroups` (required): the slot the student holds when asking; it identifies which of a course's slot fields is meant
  - `note`: `String?` (the student's optional preference, max 1000)
  - `status`: `SlotChangeStatus` = `PENDING`; `statusUpdatedAt`: `Date` (required, set on creation and on every transition)
  - `replacementSlot`: `ObjectId -> slotGroups ?` (set only when approved), `responseNote`: `String?` (max 1000), `decidedBy`: `ObjectId -> users ?`, `decidedAt`: `Date?`
    - Compatibility with existing student request records/APIs: `componentType` mirrors `slotType`, `preferenceNote` mirrors `note`, `response` mirrors `responseNote`, and `respondedBy`/`respondedAt` mirror `decidedBy`/`decidedAt`. `slotField` optionally retains the exact assigned entry field (including a second lecture/tutorial/lab). Both field shapes share this collection and synchronize on saves and updates; older records remain readable without reseeding. Storage retains the existing 2000-character student notes; staff API validation continues to limit notes to 1000 characters.
  - Indexes: `{ term, status, createdAt: -1 }`, `{ student, term, createdAt: -1 }`, `{ schedule, status }`, and a unique partial `{ schedule, currentSlot }` where `status = PENDING` (one open request per held slot).
    - Rules: the student side (Reqs 40-42) creates and withdraws; the staff side (Reqs 43-48) lists, searches, filters, compares and decides. An Advisor sees only requests of students they currently advise; a Coordinator sees all. A request is decided once: approval needs a replacement slot of the same offering and component, revalidated for seats and timetable clashes, and then the schedule entry and both slots' `assignedCount` change in one transaction (`schedules.reservedSlots` follows). Rejection changes nothing else. Student submissions set Change Request Pending; existing Ready for Student Review requests are also supported. Processing is blocked until none are `PENDING` (`advisingLifecycle.service.js`); a pending schedule returns to Ready for Student Review only after its last pending request is resolved. Staff request decisions record an `activityLogs` entry and a `SLOT_CHANGE_DECIDED` notification.

Extra-hours settlement uses integer piastres; if a verified captured gateway payment can no longer be applied (deadline, eligibility or offering changed), it is refunded once to the student's wallet in the same transaction, the request is cancelled, and the reversal is recorded. Pending directory request type `EXTRA_HOURS` is derived from requests with `open=true`.

### 7.2 Bachelor project (Req 59-60)

- `BachelorProjectSeason` enum: `WINTER | SPRING` (the project is taken in one of these two seasons).
- `BachelorProject` embedded schema (`_id: false`) in `users.studentProfile.bachelorProject`, absent when the student has no project: `{ season: BachelorProjectSeason (required), academicYear: String "YYYY-YYYY" (required), addedBy: ObjectId -> users (required), addedAt: Date (required) }`.
- `season` and `academicYear` name the one term the project is taken in: the next term of that season, counting the current one. From Winter 2026-2027, Spring means Spring 2026-2027; from Spring 2026-2027, Winter means Winter 2027-2028. It is stored on the student, not on a schedule, because a later term can be chosen before that term or its schedule exists. (It replaces `schedules.bachelorProject`, which is no longer read.)
- The project is not a catalogue course and holds no slot or seat. Its rules apply only in its own term (`projectInTerm` in `utils/bachelorProject.js`); in every other term the choice is only recorded and the schedule works as it would without it.
- Only a student who is eligible can be given it or have its term changed (Req 59: every course of semesters 1-6 and all English courses, with one or two failed courses from semesters 1-6 allowed when English is complete). A change that gives this term the project or takes it away needs this term's schedule to be NOT_STARTED, DRAFT or REOPENED, and setting it also needs the advising period to be open. A change that only concerns another term is allowed whatever this term's schedule status. Every change is an `activityLogs` entry (`BACHELOR_PROJECT_SET`, `BACHELOR_PROJECT_REMOVED`), on this term's schedule when it changes that schedule and on the user otherwise.
- `schedules.workflowStatus` stays the stored status that the edit rules check. What staff are shown (Req 59) is calculated from it: a draft or reopened schedule with an open extra-hours request shows as `PENDING_APPROVAL` (decision pending), `AWAITING_PAYMENT_CHOICE` (approved, not settled, or a gateway payment running) or `DEFERRED_TO_NEXT_INSTALLMENT` (charge deferred), in that order of priority; every other stored status is shown as it is (`utils/workflowStatus.js`). Eligibility is re-checked whenever a schedule in the project's term is validated.

In the project's term every course on that term's schedule is extra hours and follows the extra-hours approval and payment flow (7): the usable allowance is 0, the schedule's usable hours are the settled extra hours, capped at 34, and an extra-hours request is not limited to allowance + 3. Req 60 says the courses taken with the project "are treated as extra hours". Counting courses added before the project, and skipping Req 83's three-hour limit (above an allowance of 0 it would not fit one 4-hour course), are our readings: the requirements don't say. At most two core courses and two humanities may be taken with it. Humanities are German courses (`DE ...`), Seminar, Introduction to Management and Project Management; everything else counts as core.

## 8. Sprint 3: Third-party calendar OAuth and schedule synchronization (Req 116)

- `CalendarProvider` enum: `GOOGLE | MICROSOFT`.
- `CalendarSyncedEvent` embedded schema (`_id: false`): `{ slotGroup: ObjectId -> slotGroups (required), externalEventId: String (required) }`.
- `calendarConnections` / `CalendarConnection`:
  - `student`: `ObjectId -> users` (required)
  - `provider`: `String`, enum `CalendarProvider` (required)
  - `connectedEmail`: `String` (trimmed, lowercased)
  - `calendarId`: `String` (default `"primary"`)
  - `accessToken`: `String` (required, `select: false`)
  - `refreshToken`: `String` (`select: false`)
  - `tokenExpiresAt`: `Date`
  - `scopes`: `[String]` (default `[]`)
  - `lastSyncedTerm`: `ObjectId -> academicTerms`
  - `lastSyncedAt`: `Date`
  - `syncedEvents`: `[CalendarSyncedEvent]` (default `[]`)
  - `timestamps: true`
  - Unique index `{ student: 1, provider: 1 }`
  - Security rule: The platform never requests or stores a calendar password. Only OAuth 2.0 tokens (`select: false`) are stored.

## 9. Peer tutoring: students teaching each other

A self-contained feature for students, plus one Coordinator page: a student must be approved by a Coordinator before they tutor a course. It reads `users`, `courses` and `courseEnrollments` and writes only the five collections below; nothing else in the system reads them. It sends no notifications.

- Enums: `PeerTutorOfferStatus` (`PENDING | ACTIVE | PAUSED | REJECTED`), `PeerSessionStatus` (`SCHEDULED | CANCELLED`), `PeerSessionMode` (`IN_PERSON | ONLINE`), `StudyPartnerStatus` (`PENDING | ACCEPTED | DECLINED | CANCELLED | ENDED`).
- `PeerSessionAttendee` embedded schema (`_id: false`): `{ student: ObjectId -> users (required), joinedAt: Date (required) }`.
- `peerTutorOffers` / PeerTutorOffer: a student's request to tutor one course, and once approved, their offer.
  - `tutor`: `ObjectId -> users` (required), `course`: `ObjectId -> courses` (required), `description`: `String` (required, max 1000; what students read), `showGrade`: `Boolean` = false, `status`: `PeerTutorOfferStatus` = `PENDING`
  - The request, for the Coordinator: `qualifications`: `String` (30-1000 when sent; why they're a good fit), `experience`: `String` (max 500, optional), `submittedAt`: `Date`
  - The decision: `reviewedBy`: `ObjectId -> users ?` (the Coordinator), `reviewedAt`: `Date?`, `reviewNote`: `String` (max 500; required to reject)
  - `ratingCount`, `ratingSum`: `Number` = 0; `ratingScore`: `Number` (the ranking key, see below); `timestamps`
  - Indexes: unique `{ tutor, course }`, `{ status, ratingScore: -1, ratingCount: -1 }`, `{ course, status, ratingScore: -1 }`, `{ status, submittedAt }`
  - Rules: only a course the student PASSED (a `courseEnrollments` record) can be asked for, at most 10 offers per student (rejected ones don't count). A new request is PENDING until a Coordinator approves it (ACTIVE) or rejects it with a reason (REJECTED); the decision is one update that only matches a PENDING offer, so it is made once. Only ACTIVE and PAUSED offers are shown to other students, get sessions, count as partner strengths and can be changed by the tutor, who can only switch between those two. A rejected request is sent again on the same document (back to PENDING, the old decision cleared). The grade is shown to students only when `showGrade` is on; the Coordinator always sees it. A paused offer is hidden from Find a tutor and can't get new sessions. A request can be withdrawn while pending or after a rejection; an approved offer can be removed only if it never had a session, otherwise it can only be paused, so its reviews stay. Offers made before approvals existed keep their ACTIVE or PAUSED status.
- `peerTutoringSessions` / PeerTutoringSession: one revision session a tutor runs for an offer.
  - `offer`: `ObjectId -> peerTutorOffers`, `tutor`: `ObjectId -> users`, `course`: `ObjectId -> courses` (all required; tutor and course copy the offer's so lists need no join)
  - `title`: `String` (required, max 120), `description`: `String` (max 1000), `startsAt`, `endsAt`: `Date` (required, end after start), `mode`: `PeerSessionMode`, `location`: `String` (max 300; the room, required for in-person sessions and absent for online ones, which use the session chat's video call), `capacity`: `Number` (1-50)
  - `attendees`: `[PeerSessionAttendee]` (never more than `capacity`), `status`: `PeerSessionStatus` = `SCHEDULED`, `cancelledAt`: `Date?`, `cancelReason`: `String?` (max 500); `timestamps`
  - Indexes: `{ status, startsAt }`, `{ course, status, startsAt }`, `{ offer, startsAt: -1 }`, `{ tutor, startsAt: -1 }`, `{ "attendees.student": 1, startsAt: -1 }`
  - Rules: scheduled in the future, at most 90 days ahead, 30 to 240 minutes in steps of 15. Neither the tutor nor a joining student may have another session (tutoring or attending) at an overlapping time. Joining is one atomic update guarded by `$size(attendees) < capacity`, so two students can't both take the last seat. Joining and leaving close when the session starts; the tutor can't lower `capacity` below the students already joined. An online link is shown only to the tutor and to students who joined. Cancelling keeps the session (attendees still see it, marked cancelled). The phase (`UPCOMING`, `LIVE`, `ENDED`, `CANCELLED`) is worked out from the times and is not stored.
- `peerTutoringReviews` / PeerTutoringReview: an attendee's rating of a finished session.
  - `session`, `offer`, `tutor`, `course`, `reviewer` (refs, required), `rating`: whole `Number` 1-5 (required), `comment`: `String` (max 1000); `timestamps`
  - Indexes: unique `{ session, reviewer }` (one review per attendee per session, which can be changed later), `{ offer, createdAt: -1 }`
  - Rules: only a student who attended, only after the session ended, never for a cancelled one. Saving a review and re-adding up the offer's `ratingCount`, `ratingSum` and `ratingScore` happen in one transaction. Reviews are shown to others without the reviewer's name.
  - Ranking: `ratingScore = (3 x 3.5 + ratingSum) / (3 + ratingCount)`, a Bayesian average that starts every tutor at 3.5 as if they had three average reviews. One five-star review can't put a new tutor above one with many good reviews. Ties go to more reviews, then the older offer.
- `peerTutoringProfiles` / PeerTutoringProfile: a student's study-partner settings.
  - `student`: `ObjectId -> users` (unique), `seekingCourses`: `[ObjectId -> courses]` (max 10, courses of the student's major they haven't passed), `isPartnerVisible`: `Boolean` = false, `bio`: `String` (max 500); `timestamps`
  - Index: `{ isPartnerVisible, seekingCourses }`
- `studyPartnerRequests` / StudyPartnerRequest: one student asking another to study together, each explaining a course they are strong in.
  - `requester`, `recipient`: `ObjectId -> users` (required, different), `pairKey`: `String` (the two ids sorted and joined), `offeredCourse`, `wantedCourse`: `ObjectId -> courses` (required, different), `message`: `String` (max 500)
  - `status`: `StudyPartnerStatus` = `PENDING`, `isOpen`: `Boolean` (true while PENDING or ACCEPTED, set from the status before validation), `respondedAt`, `endedAt`: `Date?`, `endedBy`: `ObjectId -> users ?`; `timestamps`
  - Indexes: unique partial `{ pairKey }` where `isOpen = true` (one open request or partnership per pair, whoever asked), `{ requester, status, createdAt: -1 }`, `{ recipient, status, createdAt: -1 }`
  - Rules: a student's strengths are their ACTIVE offers. `offeredCourse` must be one of the requester's strengths and `wantedCourse` one of the recipient's, and the recipient must have `isPartnerVisible` on. At most 10 pending requests sent at once. The recipient accepts or declines, the requester can cancel while pending, and either partner can end an accepted partnership. Email addresses are shared only once a request is accepted. Suggested partners are visible students with a strength the student wants, two-way matches first.

## 10. Messaging: advisor chats and tutoring-session group chats

Students and advisors only. Two kinds of chat exist and nobody can start any other: one between an advising student and their current advisor, and one group chat per peer tutoring session. It reads `users` and `peerTutoringSessions` and writes only the two collections below.

- Enums: `ConversationType` (`DIRECT | PEER_SESSION`), `ConversationMemberState` (`ACTIVE | LEFT | DELETED`).
- `ConversationMember` embedded schema (`_id: false`): `{ user: ObjectId -> users (required), state: ConversationMemberState = ACTIVE, stateChangedAt: Date, lastReadAt: Date? }`. A user with no entry is ACTIVE with nothing read yet; an entry is written the first time the user reads, leaves or deletes.
- `conversations` / Conversation: one chat.
  - `type`: `ConversationType` (required)
  - `student`, `advisor`: `ObjectId -> users` (required for `DIRECT`, absent for `PEER_SESSION`)
  - `session`: `ObjectId -> peerTutoringSessions` (required for `PEER_SESSION`, absent for `DIRECT`)
  - `members`: `[ConversationMember]` (default `[]`)
  - `lastMessageAt`: `Date?`, `lastMessagePreview`: `String?` (max 120); `timestamps`
  - Indexes: unique partial `{ student, advisor }` where `type = DIRECT` (one chat per student and advisor pair, so a reassigned student gets a new chat with the new advisor), unique partial `{ session }` where `type = PEER_SESSION`, `{ lastMessageAt: -1 }`
  - Rules:
    - Who is in a chat is worked out live, not stored. A direct chat's two people are `student` and `advisor`. A session chat's people are the session's tutor and its current attendees, so a student who leaves the session loses the chat and nobody can be added after the session, because joining closes when the session starts.
    - A direct chat accepts new messages only while `advisor` is still the student's current advisor and ACTIVE; once the student is reassigned the chat stays readable for both and accepts no more messages.
    - A session chat accepts new messages until 7 days after the session ends, and never once the session is cancelled.
    - LEFT (the student's choice, permanent): the user stops receiving messages and can't send, and still reads the messages up to `stateChangedAt`. DELETED (permanent): the chat and its history disappear for that user only. Advisors can't leave or delete.
- `messages` / Message: one message in a chat.
  - `conversation`: `ObjectId -> conversations` (required), `sender`: `ObjectId -> users` (required), `body`: `String` (required, 1-2000 characters), `createdAt`: `Date` (immutable, no `updatedAt`)
  - Index: `{ conversation, createdAt: -1 }`
  - Rules: messages are never edited or deleted one by one.
- Video calls hold no data: they are signalled over the same socket connection and are never stored.
