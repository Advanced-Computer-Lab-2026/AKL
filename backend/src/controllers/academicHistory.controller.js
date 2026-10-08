/**
 * @file academicHistory.controller.js
 * @description HTTP handlers for an advising student's academic history
 * (Req 40) and transcript (Req 41).
 */

const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { StudentType } = require("../models/enums");
const { getAcademicHistory } = require("../services/academicHistory.service");
const { getTranscript, getTranscriptYears } = require("../services/transcript.service");
const {
  buildTranscriptPdf,
  transcriptFileName,
} = require("../services/transcriptPdf.service");

/** The /me routes exist only for ADVISING students. */
const assertAdvisingStudent = (user) => {
  if (user.studentProfile?.studentType !== StudentType.ADVISING) {
    throw new AppError(
      "Academic history is only available to advising students.",
      403,
      "FORBIDDEN",
    );
  }
};

/**
 * GET /api/students/me/academic-history
 * The student comes from the JWT; only ADVISING students have this page.
 */
const getMyAcademicHistory = asyncHandler(async (req, res) => {
  assertAdvisingStudent(req.user);
  res.json({ success: true, data: await getAcademicHistory(req.user._id) });
});

/**
 * GET /api/students/:studentId/academic-history
 * Advisors and coordinators may open any advising student.
 */
const getStudentAcademicHistory = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getAcademicHistory(req.params.studentId) });
});

/** GET /api/students/me/transcripts: the years the student can pick from. */
const getMyTranscriptYears = asyncHandler(async (req, res) => {
  assertAdvisingStudent(req.user);
  res.json({ success: true, data: await getTranscriptYears(req.user._id) });
});

/** GET /api/students/me/transcripts/:academicYear */
const getMyTranscript = asyncHandler(async (req, res) => {
  assertAdvisingStudent(req.user);
  res.json({
    success: true,
    data: await getTranscript(req.user._id, req.params.academicYear),
  });
});

/** GET /api/students/:studentId/transcripts */
const getStudentTranscriptYears = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getTranscriptYears(req.params.studentId) });
});

/** GET /api/students/:studentId/transcripts/:academicYear */
const getStudentTranscript = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await getTranscript(req.params.studentId, req.params.academicYear),
  });
});

/**
 * Builds the transcript first, so a 400/404 is still a JSON error, then sends
 * the PDF as a download.
 */
const sendTranscriptPdf = async (res, studentId, academicYear) => {
  const transcript = await getTranscript(studentId, academicYear);
  const pdf = await buildTranscriptPdf(transcript);
  res
    .set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${transcriptFileName(transcript)}"`,
      "Content-Length": pdf.length,
    })
    .send(pdf);
};

/** GET /api/students/me/transcripts/:academicYear/pdf */
const downloadMyTranscript = asyncHandler(async (req, res) => {
  assertAdvisingStudent(req.user);
  await sendTranscriptPdf(res, req.user._id, req.params.academicYear);
});

/** GET /api/students/:studentId/transcripts/:academicYear/pdf */
const downloadStudentTranscript = asyncHandler(async (req, res) => {
  await sendTranscriptPdf(res, req.params.studentId, req.params.academicYear);
});

module.exports = {
  getMyAcademicHistory,
  getStudentAcademicHistory,
  getMyTranscriptYears,
  getMyTranscript,
  getStudentTranscriptYears,
  getStudentTranscript,
  downloadMyTranscript,
  downloadStudentTranscript,
};
