# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Four roles at the German University in Cairo (GUC), each with its own screens. No role outranks another in design decisions: every screen is tuned to the role that uses it.

- **Students** check their schedule, courses, records, wallet and advisor, often several times a week. Advising students (on probation or with failed courses) also follow their advisor's decisions.
- **Advisors** manage their advising students: schedules, extra-hours requests and graduation plans for students finishing within one year.
- **Coordinators** run the term: group schedules, templates, advisor assignment, and decisions on requests and graduation plans.
- **Administrators** maintain academic terms, the course catalogue and course offerings.

Staff do dense work on laptops. Students also use phones.

## Product Purpose

Jadwal (جدول, Arabic for "schedule") is a schedule and advising system for GUC. It gives every student a weekly timetable and gives staff the workflows around it: building schedules, advising students who need help, approving requests, and planning a final year so a student graduates on time.

Success is judged by course evaluation. Jadwal is an Advanced Computer Lab project, graded against the requirement sheet (`docs-requirements.xlsx`) by evaluators who sign in with the seeded accounts and walk each requirement.

## Positioning

One system that ties the weekly timetable to the university's advising rules: hour limits by semester and probation, prerequisites, offering seasons, and the one-year graduation plan. The schedule is the product; every other screen exists to make a schedule correct.

## Operating Context

- Accounts already exist; there is no sign-up. Staff sign in with `@guc.edu.eg`, students with `@student.guc.edu.eg`.
- Work follows the academic calendar: Winter, Spring and Summer terms.
- Workflows are request and decision pairs: a student or advisor submits, a coordinator accepts or rejects with a note, and the other side is notified.
- Each user picks one of four colour palettes (espresso, light, sage, dark) in the settings menu. Every screen must work in all four.
- Schedules are printed (A4 landscape) and exported.

## Capabilities and Constraints

- Stack: React 19, TypeScript, Tailwind 4, React Router in `frontend/`; Express and Mongoose in `backend/`.
- Frontend rules live in `frontend/docs/react-conventions.md`: features don't import each other, shared UI lives in `components/`, colours come from CSS variables in `src/index.css`, and action results are toasts.
- The interface is English only. Arabic appears only as brand heritage (the jeem in the logo, the word جدول); there is no Arabic version and no right-to-left layout.
- Terminology: term, semester, credit hours, advising student, probation, extra hours, graduation plan, offering.

## Brand Commitments

- **Brand guide:** `frontend/docs/Jadwal-Brand-Guide.pdf` is the authority: calligraphic logo and the Earth palette.
- **Name and mark:** "Jadwal". The J doubles as the Arabic letter ج (jeem), with the jeem's dot as a diamond: tan on light backgrounds, sage on dark. The J itself is never recoloured.
- **Voice:** calm and plain. The guide's phrase is "calm enough for a timetable you look at every day".
- **Fonts:** Fraunces for headings, Source Sans 3 for body and UI; Noto Naskh Arabic for any Arabic text.

## Evidence on Hand

- Requirement sheet: `docs-requirements.xlsx`.
- Brand guide: `frontend/docs/Jadwal-Brand-Guide.pdf`.
- Seeded development accounts and test data, listed in `README.md`.
- No testimonials, usage numbers, customers or press exist. Future work must not invent them.

## Product Principles

1. **The schedule is the product.** Lead with the timetable; other screens serve it.
2. **Calm over clever.** A tool people open every day should never shout.
3. **Each role sees its own job.** No screen makes one role wade through another's work.
4. **Say why.** When a rule blocks something (hours, prerequisites, a locked plan), the screen says which rule and what to do next.
5. **The requirement sheet decides.** Behaviour follows the numbered requirements; ideas beyond them are confirmed first.

## Accessibility & Inclusion

- Text reaches at least 4.5:1 contrast on every palette's surfaces (the brand guide checks its own pairs; tan is decorative only and never carries small text).
- Everything works with the keyboard; inputs have labels; icon-only buttons have names.
- Motion respects the system's reduced-motion setting.
