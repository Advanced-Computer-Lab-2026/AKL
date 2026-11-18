const mongoose = require("mongoose");
const AppError = require("./AppError");

// No standalone-Mongo fallback: these operations must commit all changes or none.
module.exports = async (work) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session), {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    });
  } catch (error) {
    if (
      error.code === 20 &&
      /Transaction numbers are only allowed/.test(error.message)
    ) {
      throw new AppError(
        "This action requires MongoDB transactions. Configure your local MongoDB as a replica set, or use MongoDB Atlas, then retry.",
        503,
        "TRANSACTIONS_UNAVAILABLE",
      );
    }
    if (error.code === 11000 || error.name === "VersionError") {
      throw new AppError(
        "Another action changed this record. Refresh and retry.",
        409,
        "CONFLICT",
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
};
