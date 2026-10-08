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
