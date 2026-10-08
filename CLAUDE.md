# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Jadwal: GUC schedule and advising system. Two independent apps (no workspaces), driven from the root `package.json` via `concurrently`:
- `backend/`: Express 5, Mongoose 9 (MongoDB Atlas), CommonJS, port 5050
- `frontend/`: React 19, Vite, TypeScript, Tailwind 4, shadcn/base-ui, React Router, port 5173 (Vite proxies `/api` to the backend)

`README.md` has the seeded accounts, env vars and the login API/error-code tables. `backend/docs/SchemaPlan.md` is the data-model source of truth; models cite its sections and requirement numbers ("Req N").

## Conventions (mandatory)

Always read and abide by these before writing code:
- Frontend: `frontend/docs/react-conventions.md` (and `frontend/docs/Jadwal-Brand-Guide.pdf` for UI/brand)
- Backend: everything in `backend/docs/`, notably `server-conventions.md`, `SchemaPlan.md`, `DevelopmentPlan.md` and `README.md`

## Commands

From the repo root:
- `npm run dev` runs both apps (`dev:backend` / `dev:frontend` for one)
- `npm run seed` upserts dev accounts. It refuses to run unless the database name in `MONGODB_URI` contains `test`.
- `npm test` runs the backend Jest suite (mocked models, no database needed)

Single backend test: `npm --prefix backend test -- tests/auth.reset.test.js` (add `-t "name"` for one case).

Frontend (`cd frontend`): `npm run lint`, `npm run typecheck`, `npm run build` (`tsc -b && vite build`). There is no frontend test runner.

Backend config is `backend/.env` (copy from `.env.example`). `MONGODB_URI`, `JWT_SECRET` (32+ chars) and `ACCESS_TOKEN_TTL` are required and the server won't start without them. `SMTP_*` are optional but needed to deliver password-reset OTP emails.

## Backend architecture

Layering is routes → controllers → services → models. Controllers are thin (`asyncHandler`, return `{ success: true, data }`); business logic lives in `src/services/`; validation is zod schemas in `src/validators/` applied by `validate()` middleware. Failures throw `AppError(message, status, code, details)` and `error.middleware.js` renders `{ success: false, error: { message, code, details? } }`.

Auth is a stateless Bearer JWT (`{sub, role}`); there are no cookies, refresh tokens or denylist, so logout is purely client-side (decision recorded in SchemaPlan.md). `authenticate` re-reads the user on every request (401 if gone, 403 if inactive), then `requireRole(...)` gates by role.

Rules that span several files:
- Email domain must match role: `@guc.edu.eg` for staff, `@student.guc.edu.eg` for students (`utils/emailDomain.js`, constants in `config/constants.js`). It's enforced in the User model `pre("validate")`, at login, and in password reset.
- Login and forgot-password deliberately don't reveal whether an account exists (dummy bcrypt compare, identical responses). Keep that when touching them.
- Password reset: `auth.service.js` stores a bcrypt-hashed 6-digit OTP in `PasswordResetOtp` (10 min TTL, 5 attempts, single use), and `email.service.js` sends it via nodemailer and appends to `EmailLog`.
- Rate limiters are factories (`createLoginRateLimiter`) so tests can get a fresh counter.

Tests mock `../src/models` with `jest.mock` and load `../src/app` inside `jest.isolateModules` in `beforeEach`, so each test gets a clean app and rate-limit state. Copy `tests/auth.login.test.js` for the pattern, including its chainable `query()` stub.

## Frontend architecture

- `lib/api.ts` `apiRequest<T>` unwraps the `{success, data}` envelope and throws `ApiError(status, message, code, fieldErrors)`. A 401 (or 403 `ACCOUNT_INACTIVE`) on a request that sent a token triggers the global logout handler.
- `components/AuthProvider.tsx` owns the session (token + user in `localStorage` as `jadwal.token` / `jadwal.user`), revalidates via `/auth/me` on load, and exposes `logout`. Use `hooks/useAuth.ts`.
- Routing is in `App.tsx`: `PublicOnlyRoute` for login and forgot-password, `ProtectedRoute roles={[...]}` plus `AppShell` for each role's home (`ROLE_HOME` in `lib/auth-types.ts`).
- Feature code goes under `features/<name>/` (components, hooks, validation); shared UI is in `components/` and shadcn primitives in `components/ui/`. Import via the `@/` alias.
