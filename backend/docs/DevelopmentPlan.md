# Backend Development Plan

**Stack:** Node.js + Express + MongoDB Atlas + Mongoose

`SchemaPlan.md` is the **single source of truth** for database structure.
Update `SchemaPlan.md` before changing models or schema-related code.

---

## 1. Project Structure

```text
backend/
  src/
    config/
    models/
      schemas/
      enums/
    routes/
    controllers/
    services/
    middlewares/
    validators/
    utils/
    app.js
    server.js
  tests/
  .env.example
  package.json
```

### Responsibilities

| Layer          | Responsibility                         |
| -------------- | -------------------------------------- |
| `routes/`      | Define endpoints and middleware        |
| `controllers/` | Handle `req`/`res`                     |
| `services/`    | Business logic and database operations |
| `models/`      | Mongoose schemas/models                |
| `validators/`  | Validate incoming requests             |
| `middlewares/` | Auth, roles, validation, errors        |
| `config/`      | Environment and database setup         |
| `utils/`       | Shared utilities                       |
| `tests/`       | Automated tests                        |

---

## 2. Request Flow

```text
Request
  → Route
  → Validator
  → Auth / Role Middleware
  → Controller
  → Service
  → Model
  → MongoDB
```

### Rules

- Routes contain no business logic.
- Controllers are thin and only handle HTTP concerns.
- Controllers do not call Mongoose directly.
- Services contain business logic and database access.
- Services never use `req` or `res`.
- Validators reject invalid requests before Mongoose validation.

---

## 3. Schema-First Development

For a schema change:

```text
SchemaPlan.md
    ↓
Model / Embedded Schema
    ↓
Validator
    ↓
Service
    ↓
Controller
    ↓
Route
    ↓
Tests
```

Do not add fields, indexes, relationships, or enum values directly to code if they are not already defined in `SchemaPlan.md`.

Every model should reference the relevant `SchemaPlan.md` section and requirements in its top comment.

---

## 4. Adding a New Resource

Create the files in this order:

```text
models/<Resource>.model.js
validators/<resource>.validator.js
services/<resource>.service.js
controllers/<resource>.controller.js
routes/<resource>.routes.js
tests/...
```

Create an embedded schema in `models/schemas/` when the resource uses a `TYPE` from `SchemaPlan.md`.

---

## 5. Testing

Tests mirror `src/`.

Example:

```text
src/services/schedule.service.js
→ tests/services/schedule.service.test.js
```

Use an isolated MongoDB instance such as `mongodb-memory-server`.

Never run automated tests against the shared Atlas database.

New business logic or validation rules should have tests.

---

## 6. Git Workflow

Branches:

```text
sprint-<n>/<short-slug>
fix/<short-slug>
```

Commits use Conventional Commits:

```text
type(scope): summary
```

Examples:

```text
feat(courses): add import endpoint
fix(schedule): prevent duplicate slots
test(wallet): add transaction tests
```

Schema changes should be committed before their implementation when practical.

---

## 7. Definition of Done

A backend feature is complete when:

- `SchemaPlan.md` is up to date.
- Models match the plan.
- Validation exists where needed.
- Business logic is in services.
- Routes/controllers contain no database logic.
- Auth/roles are applied where required.
- Errors use the centralized error handler.
- Tests cover important behavior.
- ESLint and Prettier pass.
- No secrets are committed.
- Unresolved `SchemaPlan.md` decisions are not hard-coded.
