/**
 * @file probationWarning.service.js
 * @description Evaluates advising students' consecutive probation semesters and dispatches
 * a warning email after remaining on probation for two consecutive semesters (Req 118).
 */

const termName = require("../utils/termName");
const { AcademicTerm, User } = require("../models");
const {
  AcademicStanding,
  EmailTemplate,
  Role,
  StudentType,
} = require("../models/enums");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");
const { sendMail } = require("./email.service");

const resolveTargetTerm = async (termId) => {
  if (termId) {
    const term = await AcademicTerm.findById(termId).lean();
    if (!term) {
      throw new AppError("Academic term not found.", 404, "TERM_NOT_FOUND");
    }
    return term;
  }
  return getCurrentTerm();
};

/**
 * Evaluates consecutive probation semesters for active advising students in the target term
 * and sends a warning email to the student's GUC email after remaining on probation for
 * two consecutive semesters (Req 118).
 *
 * @param {Object} [options]
 * @param {string} [options.termId]
 * @param {string} [options.actorId]
 * @returns {Promise<{
 *   termId: string,
 *   evaluatedCount: number,
 *   warningsSentCount: number,
 *   warnedStudents: Array<{ id: string, studentId: string, email: string, consecutiveProbationSemesters: number }>
 * }>}
 */
const evaluateAndSendProbationWarnings = async ({
  termId,
  actorId,
  email,
  studentId,
  force = false,
} = {}) => {
  const term = await resolveTargetTerm(termId);
  const studentQuery = {
    role: Role.STUDENT,
    isActive: true,
    "studentProfile.studentType": StudentType.ADVISING,
  };
  if (email) {
    studentQuery.email = email.toLowerCase().trim();
  }
  if (studentId) {
    studentQuery["studentProfile.studentId"] = studentId.trim();
  }
  const students = await User.find(studentQuery);

  const termLabel = termName(term);
  let evaluatedCount = 0;
  let warningsSentCount = 0;
  const warnedStudents = [];

  for (const student of students) {
    const profile = student.studentProfile;
    if (!profile) continue;

    let modified = false;
    if (String(profile.lastProbationEvaluatedTerm || "") !== String(term._id)) {
      if (profile.academicStanding === AcademicStanding.PROBATION) {
        profile.consecutiveProbationSemesters =
          (profile.consecutiveProbationSemesters || 0) + 1;
      } else {
        profile.consecutiveProbationSemesters = 0;
      }
      profile.lastProbationEvaluatedTerm = term._id;
      evaluatedCount += 1;
      modified = true;
    }

    const consecutiveCount = profile.consecutiveProbationSemesters || 0;
    const isEligibleForWarning =
      profile.academicStanding === AcademicStanding.PROBATION &&
      consecutiveCount >= 2 &&
      (force || String(profile.lastProbationWarningTerm || "") !== String(term._id));

    if (isEligibleForWarning) {
      const subject = `Academic Probation Warning — ${termLabel}`;
      const text = [
        `Dear ${student.fullName} (${profile.studentId}),`,
        "",
        `Our academic records indicate that you have remained on Academic Probation for ${consecutiveCount} consecutive semesters as of ${termLabel} (current GPA: ${profile.gpa ?? "N/A"}).`,
        "",
        "Please be advised that remaining on academic probation for a third consecutive semester may result in academic termination from your program in the following semester.",
        "",
        "We strongly encourage you to meet with your assigned academic advisor immediately to review your course load, mandatory courses, and academic recovery plan.",
        "",
        "Academic Advising & Scheduling Office",
        "German University in Cairo (GUC)",
      ].join("\n");

      await sendMail({
        user: student,
        subject,
        text,
        template: EmailTemplate.PROBATION_TERMINATION_WARNING,
        relatedEntityType: "AcademicTerm",
        relatedEntityId: term._id,
        sentBy: actorId,
      });

      profile.lastProbationWarningTerm = term._id;
      modified = true;
      warningsSentCount += 1;
      warnedStudents.push({
        id: String(student._id),
        studentId: profile.studentId,
        email: student.email,
        consecutiveProbationSemesters: consecutiveCount,
      });
    }

    if (modified) {
      await student.save();
    }
  }

  return {
    termId: String(term._id),
    evaluatedCount,
    warningsSentCount,
    warnedStudents,
  };
};

module.exports = {
  evaluateAndSendProbationWarnings,
};
