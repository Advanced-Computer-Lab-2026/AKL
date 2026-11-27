/**
 * @file moveBachelorProjects.js
 * @description One-time move of bachelor projects saved the old way, on a schedule
 * (`schedules.bachelorProject`), to where they live now, on the student
 * (`users.studentProfile.bachelorProject`, SchemaPlan.md section 7.2). The term is the next one of
 * the saved season, counting the old schedule's own term. The old field is removed once handled, so
 * running it again changes nothing.
 *
 * An old choice is dropped, not moved, when the student's project was added, changed or removed
 * since the new storage, so it can't undo that.
 *
 * It only previews unless told to write. Usage (from backend/):
 *   npm run migrate:bachelor-projects             show what would change
 *   npm run migrate:bachelor-projects -- --apply  make the changes
 */

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const { AcademicTerm, ActivityLog, Schedule, User } = require("../models");
const { projectAcademicYear } = require("../utils/bachelorProject");

const BACHELOR_ACTIONS = ["BACHELOR_PROJECT_SET", "BACHELOR_PROJECT_REMOVED"];

/** Why the old choice must not replace what the student has now, or null when it can be moved. */
const reasonToDrop = async (student) => {
  if (!student?.studentProfile) return "the student no longer exists";
  if (student.studentProfile.bachelorProject?.season) return "the student already has a newer project";
  // Only changes made with the new storage record the academic year.
  const changedSince = await ActivityLog.exists({
    student: student._id,
    action: { $in: BACHELOR_ACTIONS },
    "details.academicYear": { $exists: true },
  });
  return changedSince ? "the project was changed or removed since" : null;
};

/**
 * @param {{ apply?: boolean }} [options] - Writes only when `apply` is true.
 * @returns {Promise<{ student: string, season: string, academicYear: string|null, action: "MOVE"|"DROP", reason: string|null }[]>}
 */
const moveBachelorProjects = async ({ apply = false } = {}) => {
  // Read and write the raw collection: the field is no longer in the Schedule model.
  const old = await Schedule.collection
    .find({ "bachelorProject.season": { $exists: true } })
    .sort({ "bachelorProject.addedAt": -1 })
    .toArray();

  const results = [];
  const handled = new Set();
  for (const schedule of old) {
    const { season, addedBy, addedAt } = schedule.bachelorProject;
    const student = await User.findById(schedule.student).select("studentProfile").lean();
    const term = await AcademicTerm.findById(schedule.term).select("season academicYear").lean();
    const key = String(schedule.student);
    // The most recently saved choice comes first, so later ones for the same student are older.
    let reason = handled.has(key) ? "a more recent old choice exists" : await reasonToDrop(student);
    if (!reason && !term) reason = "the schedule's term no longer exists";
    handled.add(key);
    const academicYear = term ? projectAcademicYear(season, term) : null;
    results.push({ student: key, season, academicYear, action: reason ? "DROP" : "MOVE", reason });

    if (!apply) continue;
    if (!reason) {
      await User.updateOne(
        { _id: schedule.student },
        { $set: { "studentProfile.bachelorProject": { season, academicYear, addedBy, addedAt } } },
        { runValidators: true },
      );
    }
    await Schedule.collection.updateOne({ _id: schedule._id }, { $unset: { bachelorProject: "" } });
  }
  return results;
};

const main = async () => {
  const apply = process.argv.includes("--apply");
  await connectDB();
  console.log(`Database "${mongoose.connection.name}".`);
  const results = await moveBachelorProjects({ apply });
  if (results.length === 0) console.log("No old bachelor projects to move.");
  else console.table(results);
  if (!apply && results.length > 0) console.log("Preview only, nothing saved. Add -- --apply to make these changes.");
};

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { moveBachelorProjects };
