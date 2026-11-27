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
  const doc = new PDFDocument({ margin: 48 });
  const chunks = [];
  const output = new Promise((resolve, reject) => {
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc
    .fontSize(20)
    .text(deferred ? "Deferred-payment confirmation" : "Payment receipt");
  doc
    .fontSize(11)
    .moveDown()
    .text(`Student: ${student.fullName} (${student.studentProfile.studentId})`);
  doc
    .text(`Request: ${id}`)
    .text(`Reference: ${settlement.reference}`)
    .text(`Status: ${settlement.status}`)
    .text(`Method: ${settlement.method}`)
    .text(`Confirmed: ${new Date(settlement.settledAt).toISOString()}`);
  if (deferred)
    doc
      .text("This confirmation is not proof of payment.")
      .text(`Installment: ${settlement.installmentReference}`)
      .text(`Due: ${new Date(settlement.dueDate).toISOString()}`);
  doc.moveDown();
  for (const item of request.items)
    doc.text(
      `${item.code} - ${item.name}: ${item.hours} hours x EGP ${(item.rateCents / 100).toFixed(2)} = EGP ${(item.amountCents / 100).toFixed(2)}`,
    );
  doc
    .moveDown()
    .text(
      `${deferred ? "Amount due" : "Amount paid"}: EGP ${(settlement.amountCents / 100).toFixed(2)}`,
    );
  if (settlement.reversedAt)
    doc.text(
      `Reversed: ${new Date(settlement.reversedAt).toISOString()}. Original amount is no longer outstanding/retained.`,
    );
  doc.end();
  return output;
};
module.exports = { searchStudents, options, assess, installment, receipt };
