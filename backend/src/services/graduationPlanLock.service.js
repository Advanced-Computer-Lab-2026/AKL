/**
 * @file graduationPlanLock.service.js
 * @description How a student's graduation plan limits their advising schedule.
 * The plan is built on the courses of the processed schedule for the term in
 * progress, so (rules agreed with the graduation-plan owner):
 * - While a plan is SUBMITTED or ACCEPTED, the schedule may still be reopened,
 *   but only its slots may change: no course may be added, removed or swapped.
 * - Reopening the schedule deletes a DRAFT plan (a rejected plan is a draft
 *   again). A new plan can be made once the schedule is processed again.
 *
 * Kept apart from graduationPlan.service.js so the schedule services can use
 * it without loading the plan's dependencies.
 */

const { GraduationPlan } = require("../models");
const { GraduationPlanStatus } = require("../models/enums");
const AppError = require("../utils/AppError");

/** Plans that fix the student's current courses. */
const LOCKING_STATUSES = Object.freeze([GraduationPlanStatus.SUBMITTED, GraduationPlanStatus.ACCEPTED]);

/**
 * The student's submitted or accepted plan, or null when none fixes their courses.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId
 * @param {import("mongoose").ClientSession} [session]
 * @returns {Promise<{ id: string, status: string }|null>}
 */
const findLockingPlan = async (studentId, session) => {
  const plan = await GraduationPlan.findOne({ student: studentId, status: { $in: LOCKING_STATUSES } })
    .select("status")
    .session(session ?? null)
    .lean();
  return plan ? { id: String(plan._id), status: plan.status } : null;
};

const courseSet = (entries) => new Set((entries ?? []).map((e) => String(e.course)));

/**
 * Refuses a change to the schedule's courses while a plan fixes them. Slot
 * changes (same courses) pass.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId
 * @param {{ course: any }[]} before - The schedule's entries before the change.
 * @param {{ course: any }[]} after - The entries after it.
 * @param {import("mongoose").ClientSession} [session]
 * @throws {AppError} 409 COURSES_LOCKED_BY_PLAN
 */
const assertCoursesUnchanged = async (studentId, before, after, session) => {
  const was = courseSet(before);
  const now = courseSet(after);
  const same = was.size === now.size && [...was].every((id) => now.has(id));
  if (same) return;
  const plan = await findLockingPlan(studentId, session);
  if (!plan) return;
  throw new AppError(
    plan.status === GraduationPlanStatus.ACCEPTED
      ? "This student has an accepted graduation plan, so only slots can change, not courses."
      : "This student's graduation plan is awaiting the coordinator, so only slots can change, not courses.",
    409,
    "COURSES_LOCKED_BY_PLAN",
  );
};

/**
 * Called when the schedule is reopened: the draft plan was built on courses
 * that may now change, so it is deleted.
 *
 * @returns {Promise<number>} How many drafts were deleted.
 */
const dropDraftPlanOnReopen = async (studentId, session) => {
  const { deletedCount } = await GraduationPlan.deleteMany(
    { student: studentId, status: GraduationPlanStatus.DRAFT },
    { session: session ?? undefined },
  );
  return deletedCount;
};

module.exports = { findLockingPlan, assertCoursesUnchanged, dropDraftPlanOnReopen };
