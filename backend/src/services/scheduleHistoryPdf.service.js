const PDFDocument = require("pdfkit");

const MARGIN = 30;
const HEADER_HEIGHT = 22;
const BOTTOM = 565;
const COLORS = {
  ink: "#45362D",
  pale: "#F8F4E4",
  border: "#DCD5BC",
  muted: "#6F6555",
  white: "#FFFFFF",
};

const formatDateTime = (value) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));

const cellValues = (row, includeStudent) => [
  ...(includeStudent
    ? [`${row.student.fullName}\n${row.student.studentId ?? "—"}`]
    : []),
  row.action === "PROCESSED" ? "Processed" : "Reopened",
  `Version ${row.scheduleVersion}`,
  `${row.staff.fullName}\n${row.staff.email}`,
  formatDateTime(row.createdAt),
  row.reason ?? "—",
];

const columnsFor = (includeStudent, width) => {
  const proportions = includeStudent
    ? [
        ["Student", 0.15],
        ["Action", 0.09],
        ["Schedule version", 0.1],
        ["Staff member", 0.22],
        ["Date and time (UTC)", 0.15],
        ["Reopening reason", 0.29],
      ]
    : [
        ["Action", 0.1],
        ["Schedule version", 0.11],
        ["Staff member", 0.25],
        ["Date and time (UTC)", 0.17],
        ["Reopening reason", 0.37],
      ];
  return proportions.map(([label, proportion]) => ({
    label,
    width: width * proportion,
  }));
};

const drawColumnHeader = (doc, columns, y) => {
  doc
    .save()
    .fillColor(COLORS.ink)
    .rect(MARGIN, y, doc.page.width - 2 * MARGIN, HEADER_HEIGHT)
    .fill()
    .restore();
  doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.white);
  let x = MARGIN;
  for (const column of columns) {
    doc.text(column.label, x + 4, y + 7, { width: column.width - 8 });
    x += column.width;
  }
  return y + HEADER_HEIGHT;
};

const buildScheduleHistoryPdf = (
  rows,
  { studentId, student, q, action, from, to } = {},
) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: MARGIN,
      info: {
        Title: "Schedule activity history",
        Author: "Jadwal",
      },
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const includeStudent = !studentId;
    const columns = columnsFor(includeStudent, doc.page.width - 2 * MARGIN);
    doc.font("Helvetica-Bold").fontSize(19).fillColor(COLORS.ink);
    doc.text("Schedule activity history", MARGIN, MARGIN);
    doc.font("Helvetica").fontSize(9).fillColor(COLORS.muted);
    doc.text(
      `Generated ${formatDateTime(new Date())} UTC · ${rows.length} ${rows.length === 1 ? "entry" : "entries"}`,
      MARGIN,
      MARGIN + 28,
    );
    if (student) {
      doc
        .font("Helvetica")
        .text("Student: ", MARGIN, MARGIN + 42, { continued: true })
        .font("Helvetica-Bold")
        .text(student.fullName, { continued: true })
        .font("Helvetica")
        .text(` (${student.studentId ?? "—"})`);
    }
    const actionList = Array.isArray(action) ? action : action ? [action] : [];
    const activeFilters = [
      q && `Search: ${q}`,
      actionList.length > 0 &&
        `Action: ${actionList.map((item) => (item === "PROCESSED" ? "Processed" : "Reopened")).join(", ")}`,
      (from || to) && `Date: ${from || "any"} to ${to || "any"}`,
    ].filter(Boolean);
    if (activeFilters.length) {
      doc.text(activeFilters.join(" · "), MARGIN, MARGIN + (student ? 56 : 42), {
        width: doc.page.width - 2 * MARGIN,
      });
    }

    const firstHeaderY =
      MARGIN + (activeFilters.length ? 60 : 48) + (student ? 18 : 0);
    let y = drawColumnHeader(doc, columns, firstHeaderY);
    doc.font("Helvetica").fontSize(8);

    rows.forEach((row, rowIndex) => {
      const values = cellValues(row, includeStudent);
      const heights = values.map((value, index) =>
        doc.heightOfString(value, {
          width: columns[index].width - 8,
          lineGap: 1,
        }),
      );
      const rowHeight = Math.max(22, ...heights) + 8;
      if (y + rowHeight > BOTTOM) {
        doc.addPage();
        y = drawColumnHeader(doc, columns, MARGIN);
        doc.font("Helvetica").fontSize(8);
      }

      if (rowIndex % 2 === 1) {
        doc
          .save()
          .fillColor(COLORS.pale)
          .rect(MARGIN, y, doc.page.width - 2 * MARGIN, rowHeight)
          .fill()
          .restore();
      }
      doc
        .save()
        .lineWidth(0.35)
        .strokeColor(COLORS.border)
        .rect(MARGIN, y, doc.page.width - 2 * MARGIN, rowHeight)
        .stroke()
        .restore();
      let x = MARGIN;
      values.forEach((value, index) => {
        doc.fillColor(COLORS.ink).text(value, x + 4, y + 4, {
          width: columns[index].width - 8,
          lineGap: 1,
        });
        x += columns[index].width;
      });
      y += rowHeight;
    });

    if (rows.length === 0) {
      doc.font("Helvetica").fontSize(10).fillColor(COLORS.muted);
      doc.text(
        "No schedule history entries match these filters.",
        MARGIN,
        y + 12,
      );
    }
    doc.end();
  });

const scheduleHistoryFileName = (studentId) =>
  `schedule-history-${studentId ? "student" : "all-students"}.pdf`;

module.exports = { buildScheduleHistoryPdf, scheduleHistoryFileName };
