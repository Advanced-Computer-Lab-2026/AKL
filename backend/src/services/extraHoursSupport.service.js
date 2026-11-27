const M = require("../models");
const E = require("../models/enums");
const R = require("./extraHoursRules.service");
const service = require("./extraHours.service");
const PDFDocument = require("pdfkit");
/** Up to 10 active advising students whose name, email or student ID contains `q`. */
const searchStudents = async (actor, q) => {
  await R.assertStaff(actor);
  const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const students = await M.User.find({
    role: E.Role.STUDENT,
    isActive: true,
    "studentProfile.studentType": E.StudentType.ADVISING,
    $or: [
      { fullName: pattern },
      { email: pattern },
      { "studentProfile.studentId": pattern },
    ],
  })
    .select("fullName email studentProfile.studentId")
    .sort({ fullName: 1 })
    .limit(10)
    .lean();
  return students.map((s) => ({
    id: s._id,
    fullName: s.fullName,
    email: s.email,
    studentId: s.studentProfile?.studentId ?? null,
  }));
};
const options = async (actor, studentId) => {
  await R.assertStaff(actor);
  const student = await R.studentFor(studentId);
  const term = await require("../utils/term").getCurrentTerm();
  const offerings = await M.CourseOffering.find({
    term: term._id,
    publicationStatus: E.PublicationStatus.PUBLISHED,
  })
    .populate("course")
    .lean();
  const slots = await M.SlotGroup.find({
    offering: { $in: offerings.map((o) => o._id) },
  }).lean();
  const schedule = await M.Schedule.findOne({
    student: studentId,
    term: term._id,
  }).lean();
  const assessment = await M.AdvisingAssessment.findOne({
    student: studentId,
    term: term._id,
  }).lean();
  const installments = await M.UniversityInstallment.find({
    student: studentId,
    status: E.InstallmentStatus.OPEN,
  })
    .sort({ dueDate: 1 })
    .lean();
  return {
    student: {
      id: student._id,
      fullName: student.fullName,
      studentId: student.studentProfile.studentId,
    },
    term,
    schedule,
    allowance: withProject(R.allowance(student.studentProfile), student, term),
    assessment,
    installments,
    isMine: R.isAssignedAdvisor(actor, student),
    offerings: offerings.filter((o) => o.course),
    slots,
  };
};
/** In the bachelor project's term every course is extra hours, so the usable allowance is 0 (Req 60). */
const withProject = (allowance, student, term) => ({
  ...allowance,
  standard: R.allowanceWithProject(allowance.standard, student, term),
  hasBachelorProject: R.hasBachelorProject(student, term),
});
const assess = async (actor, studentId, body) => {
  if (actor.role !== E.Role.COORDINATOR)
    R.fail("Coordinator access required.", "FORBIDDEN", 403);
  await R.studentFor(studentId);
  await R.termFor(body.termId);
  return M.AdvisingAssessment.findOneAndUpdate(
    { student: studentId, term: body.termId },
    {
      $set: {
        expectedGraduationDate: body.expectedGraduationDate,
        evidence: body.evidence,
        updatedBy: actor._id,
      },
    },
    { upsert: true, new: true, runValidators: true },
  );
};
const installment = async (actor, studentId, body) => {
  if (actor.role !== E.Role.COORDINATOR)
    R.fail("Coordinator access required.", "FORBIDDEN", 403);
  await R.studentFor(studentId);
  if (new Date(body.dueDate) <= new Date())
    R.fail(
      "Installment due date must be in the future.",
      "VALIDATION_ERROR",
      400,
    );
  return M.UniversityInstallment.create({ student: studentId, ...body });
};
// The printed receipt looks like the printed schedule: Helvetica, the espresso
// header band, and the cream and sage palette, laid out as a receipt.
const PDF = {
  ink: "#45362D",
  cream: "#F8F4E4",
  paper: "#FBF8EE",
  line: "#DCD5BC",
  muted: "#6F6555",
  sage: "#ADC178",
  apricot: "#C48E5F",
  brick: "#9E3B2A",
  margin: 48,
};
const pdfDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Africa/Cairo",
      }).format(new Date(value))
    : "—";
const pdfDateTime = (value) =>
  value
    ? `${pdfDate(value)}, ${new Intl.DateTimeFormat("en-GB", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Africa/Cairo",
      }).format(new Date(value))}`
    : "—";
const egp = (cents) => `EGP ${(cents / 100).toFixed(2)}`;
const METHOD_LABEL = {
  WALLET: "Wallet",
  GATEWAY: "Card payment",
  INSTALLMENT: "Next installment",
};
/** One labelled value in the details card. */
const pdfField = (doc, x, y, width, label, value) => {
  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .fillColor(PDF.muted)
    .text(label.toUpperCase(), x, y, { width, characterSpacing: 0.4 });
  doc
    .font("Helvetica")
    .fontSize(11)
    .fillColor(PDF.ink)
    .text(String(value ?? "—"), x, y + 11, { width });
};
const drawReceipt = (doc, { id, student, request, settlement, deferred }) => {
  const m = PDF.margin;
  const width = doc.page.width - 2 * m;
  // Header band, like the schedule's day headings.
  doc.roundedRect(m, m, width, 64, 6).fill(PDF.ink);
  doc
    .font("Helvetica-Bold")
    .fontSize(20)
    .fillColor(PDF.cream)
    .text(
      deferred ? "Deferred-payment confirmation" : "Payment receipt",
      m + 16,
      m + 14,
      {
        width: width - 32,
      },
    );
  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor(PDF.line)
    .text("Jadwal  ·  Extra-hours request", m + 16, m + 40);
  doc.fontSize(9).text(`Generated ${pdfDate(new Date())}`, m + 16, m + 40, {
    width: width - 32,
    align: "right",
  });

  // Status: a paid receipt and a deferred confirmation never look alike.
  const reversed = Boolean(settlement.reversedAt);
  const status = reversed
    ? { label: "REFUNDED", fill: PDF.line, text: PDF.ink }
    : deferred
      ? { label: "DEFERRED  ·  NOT PAID", fill: PDF.apricot, text: PDF.ink }
      : { label: "PAID", fill: PDF.sage, text: PDF.ink };
  const labelWidth =
    doc.font("Helvetica-Bold").fontSize(9).widthOfString(status.label) + 24;
  const statusY = m + 82;
  doc.roundedRect(m, statusY, labelWidth, 20, 10).fill(status.fill);
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor(status.text)
    .text(status.label, m, statusY + 6, { width: labelWidth, align: "center" });

  // Details card.
  const cardY = statusY + 36;
  const rows = deferred
    ? [
        [
          ["Student", student.fullName],
          ["Student ID", student.studentProfile.studentId],
        ],
        [
          ["Request", id],
          ["Reference", settlement.reference],
        ],
        [
          ["Related installment", settlement.installmentReference],
          ["Due date", pdfDate(settlement.dueDate)],
        ],
        [
          ["Amount due", egp(settlement.amountCents)],
          ["Confirmed on", pdfDate(settlement.settledAt)],
        ],
      ]
    : [
        [
          ["Student", student.fullName],
          ["Student ID", student.studentProfile.studentId],
        ],
        [
          ["Request", id],
          ["Paid on", pdfDateTime(settlement.settledAt)],
        ],
        [
          [
            "Payment method",
            METHOD_LABEL[settlement.method] ?? settlement.method,
          ],
          ["Transaction reference", settlement.reference],
        ],
      ];
  const rowHeight = 46;
  const cardHeight = rows.length * rowHeight + 12;
  doc.roundedRect(m, cardY, width, cardHeight, 6).fill(PDF.cream);
  doc
    .roundedRect(m, cardY, width, cardHeight, 6)
    .lineWidth(0.5)
    .stroke(PDF.line);
  const half = (width - 48) / 2;
  rows.forEach((pair, index) => {
    const y = cardY + 14 + index * rowHeight;
    pair.forEach(([label, value], column) =>
      pdfField(doc, m + 16 + column * (half + 16), y, half, label, value),
    );
    if (index < rows.length - 1)
      doc
        .moveTo(m + 16, y + rowHeight - 8)
        .lineTo(m + width - 16, y + rowHeight - 8)
        .lineWidth(0.4)
        .stroke(PDF.line);
  });

  // The charged courses, as receipt lines.
  let y = cardY + cardHeight + 24;
  const cols = [
    { label: "Course", x: m + 12, width: width - 12 - 250, align: "left" },
    { label: "Hours", x: m + width - 250, width: 44, align: "right" },
    { label: "Rate", x: m + width - 196, width: 90, align: "right" },
    { label: "Amount", x: m + width - 100, width: 88, align: "right" },
  ];
  doc.roundedRect(m, y, width, 22, 4).fill(PDF.ink);
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(PDF.cream);
  for (const c of cols)
    doc.text(c.label, c.x, y + 7, { width: c.width, align: c.align });
  y += 22;
  for (const item of request.items) {
    doc.font("Helvetica-Bold").fontSize(10).fillColor(PDF.ink);
    doc.text(item.code, cols[0].x, y + 8, {
      width: cols[0].width,
      continued: true,
    });
    doc
      .font("Helvetica")
      .fillColor(PDF.muted)
      .text(`  ${item.name}`, { width: cols[0].width });
    doc.font("Helvetica").fontSize(10).fillColor(PDF.ink);
    doc.text(String(item.hours), cols[1].x, y + 8, {
      width: cols[1].width,
      align: "right",
    });
    doc.text(egp(item.rateCents), cols[2].x, y + 8, {
      width: cols[2].width,
      align: "right",
    });
    doc.text(egp(item.amountCents), cols[3].x, y + 8, {
      width: cols[3].width,
      align: "right",
    });
    y += 30;
    doc
      .moveTo(m, y)
      .lineTo(m + width, y)
      .lineWidth(0.4)
      .stroke(PDF.line);
  }

  // Total.
  y += 14;
  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor(PDF.muted)
    .text(deferred ? "Amount due" : "Amount paid", m + width - 260, y + 4, {
      width: 120,
      align: "right",
    });
  doc
    .fontSize(18)
    .fillColor(PDF.ink)
    .text(egp(settlement.amountCents), m + width - 136, y, {
      width: 136,
      align: "right",
    });
  y += 42;

  // Notes: a deferral is not proof of payment; a refund says so.
  const note = (text, color) => {
    const height =
      doc
        .font("Helvetica")
        .fontSize(9.5)
        .heightOfString(text, { width: width - 32 }) + 20;
    doc.roundedRect(m, y, width, height, 6).fill(PDF.paper);
    doc.roundedRect(m, y, width, height, 6).lineWidth(0.8).stroke(color);
    doc.fillColor(PDF.ink).text(text, m + 16, y + 10, { width: width - 32 });
    y += height + 10;
  };
  if (deferred)
    note(
      "This is a deferred-payment confirmation, not a receipt. The amount has not been paid; it is due with the installment above.",
      PDF.apricot,
    );
  if (reversed)
    note(
      `Refunded on ${pdfDate(settlement.reversedAt)}. The original amount is no longer outstanding or retained.`,
      PDF.brick,
    );

  // Footer.
  const footerY = doc.page.height - m - 24;
  doc
    .moveTo(m, footerY)
    .lineTo(m + width, footerY)
    .lineWidth(0.4)
    .stroke(PDF.line);
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(PDF.muted)
    .text(
      `Jadwal  ·  German University in Cairo  ·  Reference ${settlement.reference}`,
      m,
      footerY + 8,
      {
        width,
        align: "center",
        lineBreak: false,
      },
    );
};
const receipt = async (actor, id) => {
  const { request, settlement } = await service.detail(actor, id);
  if (!settlement)
    R.fail(
      "No payment receipt or deferred confirmation is available.",
      "NOT_FOUND",
      404,
    );
  const deferred = settlement.method === E.SettlementOption.INSTALLMENT;
  const student = await M.User.findById(request.student).select(
    "fullName studentProfile.studentId",
  );
  const doc = new PDFDocument({ size: "A4", margin: PDF.margin });
  const chunks = [];
  const output = new Promise((resolve, reject) => {
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  drawReceipt(doc, { id, student, request, settlement, deferred });
  doc.end();
  return output;
};
module.exports = { searchStudents, options, assess, installment, receipt };
