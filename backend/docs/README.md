# Backend Project Starter Guide

Welcome to the backend documentation! This guide will help you understand the architecture, project structure, and workflow for this Node.js API.

## 1. Starter Guide

### Prerequisites
- Node.js installed
- MongoDB Atlas account (or local MongoDB instance)

### Setup
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Environment Variables:**
   Copy the example environment file and fill in your details:
   ```bash
   cp .env.example .env
   ```
   *Note: `MONGODB_URI` and other variables must be provided. Configuration is strictly validated on startup.*

3. **Start the server:**
   - **Development mode** (auto-reloads on changes using Node 20+ `--watch`):
     ```bash
     npm run dev
     ```
   - **Production mode**:
     ```bash
     npm start
     ```

## 2. Architecture Rationale

**Stack:** Node.js, Express 5, MongoDB, Mongoose.

We chose a modular, layered "Controller-Service-Route" architecture to ensure clear separation of concerns:
- **Scalability & Maintainability:** Splitting the codebase into configurations, routes, controllers, and models makes it easier to scale the application and assign features to different developers.
- **Robust Error Handling:** A centralized error-handling strategy (using `AppError` and `asyncHandler`) standardizes API responses and catches async errors automatically.
- **Type Safety & Consistency:** Strict schema definitions, environment variable validation at startup, and centralized enums prevent silent failures and ensure data integrity.

## 3. Directory & File Structure

Here is what each key file and directory does:

- `src/server.js`: The main entry point. It connects to the database and starts the HTTP server.
- `src/app.js`: Configures the Express application, applies global middleware (like CORS and JSON body parsers), and mounts the main API router.
- `src/config/`:
  - `env.js`: Reads `process.env` and strictly validates required environment variables to fail fast if something is missing.
  - `db.js`: Handles the Mongoose connection logic.
  - `constants.js`: Holds system-wide constants.
- `src/routes/`: Defines the API endpoints (e.g., `camelCase.routes.js`) and maps HTTP verbs and paths to the corresponding controller functions.
- `src/controllers/`: Contains the request handlers. Controllers extract data from requests, call business logic, and send standardized JSON responses.
- `src/middleware/`: Custom Express middleware, such as authentication (`auth.middleware.js`), role checking, and global error handling.
- `src/models/`: Contains all Mongoose models (e.g., `PascalCase.model.js`).
  - `models/enums/index.js`: Centralized frozen objects for enums (e.g., Roles, Statuses).
  - `models/schemas/`: Embedded/reusable sub-schemas that are not full Mongoose models.
- `docs/`: Contains project documentation, including this README, database schema plans (`SchemaPlan.md`), and coding conventions (`server-conventions.md`).

## 4. How to Work on the Project

When contributing to this backend, please follow these guidelines:

1. **Follow Naming Conventions:**
   - Models: `PascalCase.model.js`
   - Controllers/Routes/Services: `camelCase.controller.js`, `camelCase.routes.js`, etc.
   - Refer to [server-conventions.md](./server-conventions.md) for a complete list.

2. **Schema & Database Changes:**
   - Do not invent schema fields outside of what is defined in `SchemaPlan.md`.
   - Never rely on Mongoose pluralization; pass the explicit collection name to `mongoose.model()`.
   - Add new reusable types to `models/schemas/`.

3. **Error Handling:**
   - Never throw generic strings or `Error` objects. Use `throw new AppError("Message", statusCode)`.
   - The global error middleware will automatically format the response.

4. **Authentication & Roles:**
   - Use `auth.middleware.js` to protect routes and verify JWT tokens.
   - When checking roles, use `requireRole(Role.ADVISOR)` instead of hardcoding strings. All roles must come from the `Role` enum.

5. **Code Style:**
   - We use `async/await` and modern ES6+ features. Avoid callback-style Mongoose code and bare `.then()` chains.
   - Keep code formatted via Prettier/ESLint. No `var` declarations; use `const` by default.
   - Do not leave commented-out code in your merged changes.

For deeper details on coding standards and exact implementation details, please read [server-conventions.md](./server-conventions.md) and [DevelopmentPlan.md](./DevelopmentPlan.md).
