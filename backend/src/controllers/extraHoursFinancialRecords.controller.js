const service = require("../services/extraHoursFinancialRecords.service");
const { buildExtraHoursFinancialRecordsPdf } = require("../services/extraHoursFinancialRecordsPdf.service");

const list = async (req, res) => {
  res.json({ success: true, ...(await service.list(req.user, req.query)) });
};

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  const safeText = /^[\t\r\n ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const exportCsv = async (req, res) => {
  const records = await service.listForExport(req.user, req.query);
  const rows = [
    [
      "Student",
      "Student ID",
      "Request ID",
      "Courses",
      "Requested hours",
      "Amount (EGP)",
      "Settlement option",
      "Transaction / charge reference",
      "Relevant date",
      "Status",
      "Record ID",
    ],
    ...records.map((record) => [
      record.student?.fullName,
      record.student?.studentId,
      record.request?.id,
      record.request?.courseCodes.join(", "),
      record.request?.requestedHours,
      (record.amountCents / 100).toFixed(2),
      record.settlementOption,
      record.reference,
      new Date(record.date).toISOString(),
      record.status,
      record.id,
    ]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  res
    .type("text/csv; charset=utf-8")
    .attachment("extra-hours-financial-records.csv")
    .send(`\uFEFF${csv}`);
};

const exportPdf = async (req, res) => {
  const records = await service.listForExport(req.user, req.query);
  const pdf = await buildExtraHoursFinancialRecordsPdf(records, req.query);
  res
    .type("application/pdf")
    .attachment("extra-hours-financial-records.pdf")
    .send(pdf);
};

module.exports = { list, exportCsv, exportPdf };
