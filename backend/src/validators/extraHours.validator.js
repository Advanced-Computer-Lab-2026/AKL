const { z } = require("zod");
const E = require("../models/enums");
const id = z.string().regex(/^[a-f\d]{24}$/i);
const note = z.string().trim().min(1).max(2000);
const entry = z.strictObject({
  offering: id,
  lectureSlot: id.nullish(),
  tutorialSlot: id.nullish(),
  labSlot: id.nullish(),
  lectureSlot2: id.nullish(),
  tutorialSlot2: id.nullish(),
  labSlot2: id.nullish(),
});
const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return val;
};

module.exports = {
  params: z.object({
    requestId: id.optional(),
    studentId: id.optional(),
    attemptId: id.optional(),
  }),
  create: z.strictObject({
    studentId: id,
    termId: id,
    entries: z.array(entry).min(1).max(20),
    requestedHours: z.number().positive().max(34),
    note: note.optional(),
  }),
  decision: z.strictObject({
    decision: z.enum([
      E.ExtraHoursDecision.APPROVED,
      E.ExtraHoursDecision.REJECTED,
    ]),
    note,
  }),
  reason: z.strictObject({ note }),
  settle: z.strictObject({
    method: z.enum([E.SettlementOption.WALLET, E.SettlementOption.INSTALLMENT]),
  }),
  assessment: z.strictObject({
    termId: id,
    expectedGraduationDate: z.iso.datetime().nullable(),
    evidence: note,
  }),
  installment: z.strictObject({
    reference: z.string().trim().min(1).max(100),
    dueDate: z.iso.datetime(),
  }),
  studentSearch: z.object({ q: z.string().trim().min(1).max(100) }),
  query: z.object({
    // Part of a student ID, e.g. "64-12" or "345".
    studentId: z.string().trim().min(1).max(20).optional(),
    // One student's requests, by their record id.
    student: id.optional(),
    // Part of a course's code or name, e.g. "csen 5" or "data".
    course: z.string().trim().min(1).max(100).optional(),
    requestedBy: z.preprocess(toArray, z.array(id).min(1).optional()),
    term: id.optional(),
    decision: z.preprocess(toArray, z.array(z.enum(Object.values(E.ExtraHoursDecision))).min(1).optional()),
    settlementOption: z.preprocess(toArray, z.array(z.enum(Object.values(E.SettlementOption))).min(1).optional()),
    settlementStatus: z.preprocess(toArray, z.array(z.enum(Object.values(E.SettlementStatus))).min(1).optional()),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};
