const mongoose = require("mongoose");
const env = require("../config/env");
const connect = require("../config/db");
const seed = require("./seedExtraHoursData");
(async () => {
  try {
    if (env.nodeEnv === "production")
      throw new Error("Demo seeding is disabled in production.");
    await connect();
    if (!mongoose.connection.name.toLowerCase().includes("test"))
      throw new Error("Demo seed requires a database name containing test.");
    const { users, term } = await seed(env.seedPassword || "Jadwal-Dev-2026!");
    await Promise.all(
      [
        "ExtraHoursRequest",
        "ExtraHoursSettlement",
        "GatewayAttempt",
        "AdvisingAssessment",
        "UniversityInstallment",
      ].map((name) => require("../models")[name].createIndexes()),
    );
    console.log(
      JSON.stringify(
        {
          message:
            "Additive extra-hours demo ready; existing records preserved.",
          studentId: String(users.student._id),
          studentEmail: users.student.email,
          advisorEmail: users.advisor.email,
          coordinatorEmail: users.coordinator.email,
          termId: String(term._id),
        },
        null,
        2,
      ),
    );
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
