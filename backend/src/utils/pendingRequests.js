// SchemaPlan.md section 7: unresolved extra-hours requests in the advising directory.
const { ExtraHoursRequest } = require("../models");
const PENDING_REQUEST_TYPES = Object.freeze(["EXTRA_HOURS"]);
const getPendingRequestTypesByStudent = async (studentIds, term) => {
  const result = new Map();
  if (!term || !studentIds.length) return result;
  const pending = await ExtraHoursRequest.find({
    student: { $in: studentIds },
    term: term._id,
    open: true,
  })
    .select("student")
    .lean();
  for (const request of pending)
    result.set(String(request.student), ["EXTRA_HOURS"]);
  return result;
};
module.exports = { PENDING_REQUEST_TYPES, getPendingRequestTypesByStudent };
