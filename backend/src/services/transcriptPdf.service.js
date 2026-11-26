/**
 * @file transcriptPdf.service.js
 * @description Req 42: renders a transcript (the output of transcript.service
 * getTranscript) as a PDF. Generated on the fly and never stored
 * (SchemaPlan.md decision log row 42).
 */

const termName = require("../utils/termName");
const PDFDocument = require("pdfkit");
const { ExamSitting, Grade, Major, Season } = require("../models/enums");

const MAJOR_LABELS = Object.freeze({
  [Major.CS]: "Computer Science",
  [Major.DMET]: "Digital Media Engineering & Technology",
});

const SEASON_LABELS = Object.freeze({
  [Season.WINTER]: "Winter",
  [Season.SPRING]: "Spring",
  [Season.SUMMER]: "Summer",
});

const SITTING_LABELS = Object.freeze({
  [ExamSitting.REGULAR]: "Regular",
  [ExamSitting.FIRST_MAKEUP]: "First makeup",
  [ExamSitting.SECOND_MAKEUP]: "Second makeup",
});

/** Grade enum values are stored as Ap / Am; print them as A+ / A-. */
const formatGrade = (grade) =>
  Object.values(Grade).includes(grade)
    ? grade.replace(/p$/, "+").replace(/m$/, "-")
    : String(grade);

const MARGIN = 50;
const COLUMNS = Object.freeze([
  { label: "Code", key: "courseCode", width: 75 },
  { label: "Course", key: "name", width: 200 },
  { label: "Hours", key: "creditHours", width: 45 },
  { label: "Grade", key: "grade", width: 45 },
  { label: "Points", key: "gradePoints", width: 50 },
  { label: "Result", key: "passed", width: 80 },
]);

const cellText = (course, key) => {
  if (key === "grade") return formatGrade(course.grade);
  if (key === "passed") return course.passed ? "Passed" : "Failed";
  return String(course[key] ?? "");
};

/**
 * Starts a new page when fewer than `needed` points are left on this one.
 * @returns {boolean} Whether a page was added.
 */
const ensureSpace = (doc, needed) => {
  if (doc.y + needed <= doc.page.height - MARGIN) return false;
  doc.addPage();
  return true;
};

const HEADER = COLUMNS.map((column) => column.label);

/** Draws one table row; a course row that starts a new page repeats the header first. */
const drawRow = (doc, values, font) => {
  doc.font(font).fontSize(9);
  const height = Math.max(
    ...COLUMNS.map((column, i) =>
      doc.heightOfString(values[i], { width: column.width - 6 }),
    ),
  );
  if (ensureSpace(doc, height + 6) && values !== HEADER) {
    drawRow(doc, HEADER, "Helvetica-Bold");
    doc.font(font).fontSize(9);
  }

  const top = doc.y;
  let x = MARGIN;
  COLUMNS.forEach((column, i) => {
    doc.text(values[i], x, top, { width: column.width - 6 });
    x += column.width;
  });
  doc.x = MARGIN;
  doc.y = top + height + 6;
};

const drawSitting = (doc, { sitting, courses }) => {
  ensureSpace(doc, 50);
  doc.moveDown(0.5).font("Helvetica-Bold").fontSize(10).text(SITTING_LABELS[sitting] ?? sitting);
  doc.moveDown(0.3);
  drawRow(doc, HEADER, "Helvetica-Bold");
  courses.forEach((course) =>
    drawRow(doc, COLUMNS.map((column) => cellText(course, column.key)), "Helvetica"),
  );
};

/**
 * @param {Object} transcript - `{ student, academicYear, terms }` from getTranscript.
 * @returns {Promise<Buffer>} The finished PDF.
 */
const buildTranscriptPdf = (transcript) =>
  new Promise((resolve, reject) => {
    const { student, academicYear, terms } = transcript;
    const doc = new PDFDocument({
      size: "A4",
      margin: MARGIN,
      info: {
        Title: `Transcript ${student.studentId} ${academicYear}`,
        Author: "GUC MET Advising",
      },
    });

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.font("Helvetica-Bold").fontSize(18).text("Academic Transcript");
    doc.moveDown(0.5).font("Helvetica").fontSize(11);
    doc.text(`Name: ${student.fullName}`);
    doc.text(`Student ID: ${student.studentId}`);
    doc.text(`Major: ${MAJOR_LABELS[student.major] ?? student.major}`);
    doc.text(`Academic year: ${academicYear}`);

    if (terms.length === 0) {
      doc.moveDown().text("No results have been recorded for this academic year yet.");
    }

    terms.forEach((term) => {
      ensureSpace(doc, 80);
      doc.moveDown().font("Helvetica-Bold").fontSize(14).text(termName({ season: term.season, academicYear }));
      term.sittings.forEach((sitting) => drawSitting(doc, sitting));
    });

    doc.end();
  });

/** e.g. "transcript-55-4321-2025-2026.pdf" */
const transcriptFileName = ({ student, academicYear }) =>
  `transcript-${student.studentId}-${academicYear}.pdf`;

module.exports = { buildTranscriptPdf, formatGrade, transcriptFileName };
