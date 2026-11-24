/**
 * @file seedExitExamStudents.js
 * @description Two advising students for testing exit exams (Reqs 103, 107-109, 115):
 * `node src/scripts/seedExitExamStudents.js`.
 *
 * Both are copies of Ahmed Tawfik (CS, advisor Nada Fawzy), but in semester 9: Winter is an odd
 * semester, so this Winter is semester 9, the coming Spring is their last (10), and Summer or anything
 * after is a delay. They get the same passed history (semesters 1-8), the same Winter schedule
 * (finalized here) and the same courses left, plus failed Winter-only courses that are not in this
 * term's schedule, so no term before graduation offers them:
 * - Rana Khalil: one failed course (CSEN 701). The advisor can request an exit exam for it; once
 *   approved the plan can be submitted without placing it.
 * - Hazem Adel: two failed courses (CSEN 701, CSEN 702). The advisor can request an exit exam for
 *   one of them; the other still needs a term before the plan can be submitted.
 *
 * Idempotent: removes the two students' earlier copies (and their plans and exit-exam requests)
 * first. Only adds new records; nothing of Ahmed's or anyone else's changes. Refuses to run unless
 * the database name contains "test". No exit-exam requests are seeded.
 */

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const {
  CourseEnrollment,
  Course,
  ExitExamRequest,
  GraduationPlan,
  GraduationPlanSubmission,
  Schedule,
} = require("../models");

const SOURCE_EMAIL = "ahmed.tawfik@student.guc.edu.eg";
const STUDENTS = [
  {
    email: "rana.khalil@student.guc.edu.eg",
    fullName: "Rana Khalil",
    studentId: "56-50190",
    failed: ["CSEN 701"],
  },
  {
    email: "hazem.adel@student.guc.edu.eg",
    fullName: "Hazem Adel",
    studentId: "56-50191",
    failed: ["CSEN 701", "CSEN 702"],
  },
];

const run = async () => {
  await connectDB();
  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes("test")) {
    throw new Error(
      `Refusing to seed database "${dbName}": its name must contain "test".`,
    );
  }
  // The raw collection keeps the password hash, which the model hides.
  const users = mongoose.connection.db.collection("users");
  const source = await users.findOne({ email: SOURCE_EMAIL });
  if (!source)
    throw new Error(
      `${SOURCE_EMAIL} isn't in the database; run the main seeds first.`,
    );
  const sourceEnrollments = await CourseEnrollment.find({
    student: source._id,
  }).lean();
  const sourceSchedules = await Schedule.find({ student: source._id }).lean();

  for (const spec of STUDENTS) {
    const old = await users.findOne({ email: spec.email });
    if (old) {
      await Promise.all([
        CourseEnrollment.deleteMany({ student: old._id }),
        Schedule.deleteMany({ student: old._id }),
        GraduationPlan.deleteMany({ student: old._id }),
        GraduationPlanSubmission.deleteMany({ student: old._id }),
        ExitExamRequest.deleteMany({ student: old._id }),
        users.deleteOne({ _id: old._id }),
      ]);
    }

    const now = new Date();
    const _id = new mongoose.Types.ObjectId();
    const { _id: ignored, ...profile } = source.studentProfile;
    await users.insertOne({
      ...source,
      _id,
      email: spec.email,
      fullName: spec.fullName,
      studentProfile: {
        ...profile,
        _id: new mongoose.Types.ObjectId(),
        studentId: spec.studentId,
        // Winter is an odd semester: this term is semester 9, so the coming Spring is the last (10).
        currentSemester: 9,
        advisingReason: "FAILED_COURSES",
      },
      createdAt: now,
      updatedAt: now,
    });

    const failedIds = new Set(
      (
        await Course.find({ code: { $in: spec.failed } })
          .select("_id")
          .lean()
      ).map((c) => String(c._id)),
    );
    if (failedIds.size !== spec.failed.length)
      throw new Error(`Missing one of ${spec.failed.join(", ")}.`);
    await CourseEnrollment.insertMany(
      sourceEnrollments.map(
        ({ _id: e, createdAt, updatedAt, ...enrollment }) => ({
          ...enrollment,
          student: _id,
          // Failed at every sitting, so the course is still to do.
          status: failedIds.has(String(enrollment.course))
            ? "FAILED"
            : enrollment.status,
        }),
      ),
    );
    await Schedule.insertMany(
      sourceSchedules.map(({ _id: s, createdAt, updatedAt, ...schedule }) => ({
        ...schedule,
        student: _id,
        // Finalized, so a graduation plan can be made (whatever state Ahmed's is in now).
        workflowStatus: "PROCESSED",
        entries: schedule.entries.map(({ _id: entryId, ...entry }) => entry),
      })),
    );
    console.log(
      `${spec.fullName} (${spec.studentId}): failed ${spec.failed.join(", ")}, same advisor as ${SOURCE_EMAIL}.`,
    );
  }
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});
