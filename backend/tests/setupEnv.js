// Test-only configuration, set before src/config/env.js loads. dotenv never
// overrides variables that are already set, so tests don't depend on .env.
process.env.NODE_ENV = "test";
process.env.DOTENV_CONFIG_QUIET = "true";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/jadwal-test-unused";
process.env.JWT_SECRET = "test-secret-that-is-definitely-longer-than-32-chars";
process.env.ACCESS_TOKEN_TTL = "15m";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.SMTP_HOST = "smtp.test.invalid";
process.env.SMTP_FROM = "Jadwal <noreply@test.invalid>";
