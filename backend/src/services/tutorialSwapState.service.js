const { ScheduleTemplate, ScheduleSwapRequest, GroupSchedule } = require("../models");

// Templates historically use both "T3" and "3" for Tutorial 3.
const parseTutorial = (value) => {
  const match = /^(?:T(?:utorial)?\s*)?(\d+)$/i.exec(String(value ?? "").trim());
  const number = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(number) && number > 0 ? number : null;
};

const tutorialNumberOf = async (schedule, session) => {
  if (Number.isInteger(schedule?.tutorialNumber)) return schedule.tutorialNumber;
  if (!schedule?.template) return null;
  const template = await ScheduleTemplate.findById(schedule.template)
    .select("templateIdentifier").session(session).lean();
  return parseTutorial(template?.templateIdentifier);
};
const tutorialGroupNumberOf = (schedule) => schedule?.tutorialGroupNumber ?? schedule?.groupNumber;
const resolveTutorialGroupNumber = async (schedule, session) => {
  if (Number.isInteger(schedule?.tutorialGroupNumber)) return schedule.tutorialGroupNumber;
  const original = schedule?.template ? await ScheduleTemplate.findById(schedule.template)
    .select("term templateIdentifier").session(session).lean() : null;
  const number = schedule?.tutorialNumber ?? parseTutorial(original?.templateIdentifier);
  // Old tutorial-only swaps stored a new number but retained the lecture template.
  // Recover the assignment group from the actual tutorial seats, without moving it.
  if (original && number !== parseTutorial(original.templateIdentifier)) {
    const seats = (entries) => [...new Set(entries.flatMap((entry) =>
      [entry.tutorialSlot, entry.tutorialSlot2].filter(Boolean).map(String)))].sort().join(",");
    const currentSeats = seats(schedule.entries ?? []);
    if (currentSeats) {
      const templates = await ScheduleTemplate.find({ term: original.term })
        .select("groupSchedule templateIdentifier entries").session(session).lean();
      const match = templates.find((template) => parseTutorial(template.templateIdentifier) === number && seats(template.entries) === currentSeats);
      if (match) {
        const group = await GroupSchedule.findById(match.groupSchedule).select("groupNumber").session(session).lean();
        if (group) return group.groupNumber;
      }
    }
  }
  return tutorialGroupNumberOf(schedule);
};

// Called inside the same transaction that changes the confirmed assignment.
const invalidateOpenRequests = (students, term, reason, session, except) =>
  ScheduleSwapRequest.updateMany(
    {
      ...(term ? { term } : {}), status: "OPEN",
      $or: [{ student: { $in: students } }, { completedBy: { $in: students } }],
      ...(except ? { _id: { $ne: except } } : {}),
    },
    { $set: { status: "WITHDRAWN", invalidationReason: reason } },
    { session },
  );

module.exports = { parseTutorial, tutorialNumberOf, tutorialGroupNumberOf, resolveTutorialGroupNumber, invalidateOpenRequests };
