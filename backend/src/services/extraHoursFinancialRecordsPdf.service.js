const PDFDocument = require("pdfkit");

const MARGIN = 30;
const HEADER_HEIGHT = 22;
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

const settlementOptionLabel = {
  WALLET: "Wallet",
  GATEWAY: "Card payment",
  INSTALLMENT: "Next installment",
};

const columns = (width) =>
  [
    ["Student", 0.16],
    ["Request / courses", 0.17],
    ["Amount (EGP)", 0.09],
    ["Settlement option", 0.12],
    ["Transaction reference", 0.21],
    ["Relevant date (UTC)", 0.15],
    ["Status", 0.1],
  ].map(([label, proportion]) => ({ label, width: width * proportion }));

const cellValues = (record) => [
  record.student
    ? `${record.student.fullName}\n${record.student.studentId ?? "—"}`
    : "—",
  record.request
    ? `${record.request.id}\n${record.request.courseCodes.join(", ") || "Extra-hours request"}\n${record.request.requestedHours} ${record.request.requestedHours === 1 ? "hour" : "hours"}`
    : "—",
  (record.amountCents / 100).toFixed(2),
  settlementOptionLabel[record.settlementOption] ?? record.settlementOption,
  record.reference,
  formatDateTime(record.date),
  record.status,
];

const drawColumnHeader = (doc, cols, y) => {
  doc
    .save()
    .fillColor(COLORS.ink)
    .rect(MARGIN, y, doc.page.width - 2 * MARGIN, HEADER_HEIGHT)
    .fill()
    .restore();
  doc.font("Helvetica-Bold").fontSize(8).fillColor(COLORS.white);
  let x = MARGIN;
  for (const column of cols) {
    doc.text(column.label, x + 4, y + 7, { width: column.width - 8 });
    x += column.width;
  }
  return y + HEADER_HEIGHT;
};

const buildExtraHoursFinancialRecordsPdf = (records, filters = {}) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: MARGIN,
      info: {
        Title: "Extra-hours financial records",
        Author: "Jadwal",
      },
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const cols = columns(doc.page.width - 2 * MARGIN);
    const toList = (value) => (Array.isArray(value) ? value : value ? [value] : []);
    const selectedOptions = toList(filters.settlementOption);
    const selectedStatuses = toList(filters.status);
    const activeFilters = [
      filters.q && `Search: ${filters.q}`,
      selectedOptions.length > 0 &&
        `Settlement option: ${selectedOptions.map((opt) => settlementOptionLabel[opt] ?? opt).join(", ")}`,
      selectedStatuses.length > 0 && `Status: ${selectedStatuses.join(", ")}`,
      (filters.from || filters.to) &&
        `Date: ${filters.from || "any"} to ${filters.to || "any"}`,
    ].filter(Boolean);

    const drawPageHeader = () => {
      doc.font("Helvetica-Bold").fontSize(19).fillColor(COLORS.ink);
      doc.text("Extra-hours financial records", MARGIN, MARGIN);
      doc.font("Helvetica").fontSize(9).fillColor(COLORS.muted);
      doc.text(
        `Generated ${formatDateTime(new Date())} UTC · ${records.length} ${records.length === 1 ? "record" : "records"}`,
        MARGIN,
        MARGIN + 28,
      );
      if (activeFilters.length) {
        doc.text(activeFilters.join(" · "), MARGIN, MARGIN + 42, {
          width: doc.page.width - 2 * MARGIN,
        });
      }
      return drawColumnHeader(
        doc,
        cols,
        MARGIN + (activeFilters.length ? 60 : 48),
      );
    };

    let y = drawPageHeader();
    doc.font("Helvetica").fontSize(8);
    records.forEach((record, rowIndex) => {
      const values = cellValues(record);
      const heights = values.map((value, index) =>
        doc.heightOfString(value, {
          width: cols[index].width - 8,
          lineGap: 1,
        }),
      );
      const rowHeight = Math.max(22, ...heights) + 8;
      if (y + rowHeight > doc.page.height - MARGIN) {
        doc.addPage();
        y = drawColumnHeader(doc, cols, MARGIN);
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
          width: cols[index].width - 8,
          lineGap: 1,
        });
        x += cols[index].width;
      });
      y += rowHeight;
    });

    if (records.length === 0) {
      doc.font("Helvetica").fontSize(10).fillColor(COLORS.muted);
      doc.text(
        "No financial records match these filters.",
        MARGIN,
        y + 12,
      );
    }
    doc.end();
  });

module.exports = { buildExtraHoursFinancialRecordsPdf };
