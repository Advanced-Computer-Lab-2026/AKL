# Backend Server Conventions

**Stack:** Node.js + Express + MongoDB Atlas + Mongoose

---

## 1. Naming

| Item            | Convention                      | Example                        |
| --------------- | ------------------------------- | ------------------------------ |
| Model file      | `PascalCase.model.js`           | `CourseOffering.model.js`      |
| Embedded schema | `camelCase.schema.js`           | `eligibleGroup.schema.js`      |
| Controller      | `camelCase.controller.js`       | `courseOffering.controller.js` |
| Service         | `camelCase.service.js`          | `courseOffering.service.js`    |
| Route           | `camelCase.routes.js`           | `courseOffering.routes.js`     |
| Validator       | `camelCase.validator.js`        | `courseOffering.validator.js`  |
| Model name      | PascalCase singular             | `CourseOffering`               |
| Collection      | Exact name from `SchemaPlan.md` | `courseOfferings`              |
| Field           | Exact camelCase from plan       | `recommendedSemester`          |
| Enum value      | UPPER_SNAKE_CASE                | `READY_FOR_REVIEW`             |
| Enum export     | PascalCase                      | `PublicationStatus`            |
| Route           | kebab-case plural               | `/api/v1/course-offerings`     |
| ObjectId param  | camelCase + `Id`                | `:courseId`                    |
| Env variable    | UPPER_SNAKE_CASE                | `MONGODB_URI`                  |

Never rename or invent schema fields outside `SchemaPlan.md`.

---

## 2. Models

Every model should:

- cite `SchemaPlan.md` in its top comment;
- use an explicit collection name;
- use exact model names in `ref`;
- use enums from `models/enums/index.js`;
- define indexes in code according to `SchemaPlan.md`.

Example:

```js
module.exports = mongoose.model(
  "CourseOffering",
  courseOfferingSchema,
  "courseOfferings",
);
```

Do not rely on Mongoose collection-name pluralization.

Normal schemas:

```js
{
  timestamps: true;
}
```

Immutable collections use:

```js
{
  timestamps: {
    createdAt: true,
    updatedAt: false,
  },
}
```

---

## 3. Embedded Schemas

A `TYPE` in `SchemaPlan.md` belongs in:

```text
models/schemas/<type>.schema.js
```

Use:

```js
new Schema({...}, { _id: false })
```

unless the plan specifies otherwise.

Embedded schemas:

- are not Mongoose models;
- must not call `mongoose.model()`;
- should be reused instead of duplicated.

---

## 4. Enums

All enum values are defined once in:

```text
models/enums/index.js
```

Example:

```js
export const Role = Object.freeze({
  STUDENT: "STUDENT",
  ADVISOR: "ADVISOR",
});
```

Models and middleware should import these enums instead of hardcoding strings.

---

## 5. Virtuals

Schemas with virtual fields must enable them:

```js
schema.set("toJSON", { virtuals: true });
schema.set("toObject", { virtuals: true });
```

Virtual fields are never stored in MongoDB.

---

## 6. Errors & Responses

Use:

```js
throw new AppError("Course not found", 404);
```

Do not throw raw strings or generic `Error` objects for application errors.

All async routes use `asyncHandler(...)`.

Only `error.middleware.js` sends error responses.

### Error

```json
{
  "success": false,
  "error": {
    "message": "Course not found",
    "code": "COURSE_NOT_FOUND"
  }
}
```

### Success

```json
{
  "success": true,
  "data": {}
}
```

### Paginated list

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 134
  }
}
```

---

## 7. Authentication & Roles

Access tokens use:

```text
Authorization: Bearer <token>
```

`auth.middleware.js` verifies the JWT and attaches the user to:

```js
req.user;
```

`passwordHash` should be `select: false` and only explicitly selected when needed for login.

Roles must come from the `Role` enum:

```js
requireRole(Role.ADVISOR, Role.COORDINATOR);
```

Do not hardcode role strings.

Authorization for "own record" access must be checked server-side.

---

## 8. Environment

Never commit `.env`.

`.env.example` must contain every required variable.

Only `config/env.js` may read:

```js
process.env;
```

It validates required variables during startup and fails fast when something is missing.

All other files import configuration from `config/env.js`.

---

## 9. Code Style

Use:

- ESLint
- Prettier
- `async/await`
- `const` by default
- `let` only when reassignment is necessary

Never use:

```js
var
```

Avoid callback-style Mongoose code and bare `.then()` chains.

Do not leave commented-out code in merged changes.

---

## 10. Open Questions

Anything marked **Open** in `SchemaPlan.md` must not be assumed in code.

Implement only what is already decided, or write code that remains compatible with the unresolved choice.
