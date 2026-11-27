const { ExtraHoursSettlement, GatewayAttempt, User } = require("../models");
const { Role } = require("../models/enums");
const AppError = require("../utils/AppError");

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const dateRange = ({ from, to }) => {
  const bounds = {};
  if (from) bounds.$gte = new Date(`${from}T00:00:00.000Z`);
  if (to) {
    const exclusiveEnd = new Date(`${to}T00:00:00.000Z`);
    exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
    bounds.$lt = exclusiveEnd;
  }
  return bounds;
};

const toList = (value) => (Array.isArray(value) ? value : value ? [value] : []);

const matchField = (value) => {
  const list = toList(value);
  if (list.length === 0) return undefined;
  return list.length === 1 ? list[0] : { $in: list };
};

const filterFor = ({
  q,
  studentIds,
  settlementOption,
  status,
  dateBounds,
  dateExpression,
}) => {
  const filter = {};
  const methodFilter = matchField(settlementOption);
  const statusFilter = matchField(status);
  if (methodFilter) filter.method = methodFilter;
  if (statusFilter) filter.status = statusFilter;
  if (q) {
    const match = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { student: { $in: studentIds } },
      { reference: match },
      { installmentReference: match },
      {
        $expr: {
          $regexMatch: {
            input: { $toString: "$request" },
            regex: escapeRegex(q),
            options: "i",
          },
        },
      },
    ];
  }
  if (Object.keys(dateBounds).length) {
    filter.$expr = {
      $and: Object.entries(dateBounds).map(([operator, value]) => {
        return { [operator]: [dateExpression, value] };
      }),
    };
  }
  return filter;
};

const rowFromSettlement = (settlement) => ({
  id: `settlement:${settlement._id}`,
  student: settlement.student
    ? {
        fullName: settlement.student.fullName,
        studentId: settlement.student.studentProfile?.studentId ?? null,
      }
    : null,
  request: settlement.request
    ? {
        id: String(settlement.request._id),
        requestedHours: settlement.request.requestedHours,
        courseCodes: (settlement.request.items ?? []).map(({ code }) => code),
      }
    : null,
  amountCents: settlement.amountCents,
  settlementOption: settlement.method,
  reference:
    settlement.method === "INSTALLMENT"
      ? settlement.installmentReference || settlement.reference
      : settlement.reference,
  date:
    settlement.reversedAt ??
    settlement.settledAt ??
    settlement.updatedAt ??
    settlement.createdAt,
  status: settlement.status,
});

const rowFromGatewayAttempt = (attempt) => ({
  id: `gateway:${attempt._id}`,
  student: attempt.student
    ? {
        fullName: attempt.student.fullName,
        studentId: attempt.student.studentProfile?.studentId ?? null,
      }
    : null,
  request: attempt.request
    ? {
        id: String(attempt.request._id),
        requestedHours: attempt.request.requestedHours,
        courseCodes: (attempt.request.items ?? []).map(({ code }) => code),
      }
    : null,
  amountCents: attempt.amountCents,
  settlementOption: "GATEWAY",
  reference: attempt.reference,
  date: attempt.updatedAt ?? attempt.createdAt,
  status: attempt.status,
});

const list = async (
  actor,
  { page = 1, limit = 20, q, from, to, settlementOption, status } = {},
  { all = false } = {},
) => {
  if (![Role.COORDINATOR, Role.ADMINISTRATOR].includes(actor.role)) {
    throw new AppError(
      "Coordinator or administrator access required.",
      403,
      "FORBIDDEN",
    );
  }

  const offset = (page - 1) * limit;
  const perSourceLimit = offset + limit;
  const search = q?.trim();
  const matchingStudents = search
    ? await User.find({
        "studentProfile.studentId": new RegExp(escapeRegex(search), "i"),
      })
        .select("_id")
        .lean()
    : [];
  const studentIds = matchingStudents.map(({ _id }) => _id);
  const bounds = dateRange({ from, to });
  const settlementDateExpression = {
    $ifNull: [
      "$reversedAt",
      { $ifNull: ["$settledAt", { $ifNull: ["$updatedAt", "$createdAt"] }] },
    ],
  };
  const gatewayDateExpression = { $ifNull: ["$updatedAt", "$createdAt"] };
  const settlementFilter = filterFor({
    q: search,
    studentIds,
    settlementOption,
    status,
    dateBounds: bounds,
    dateExpression: settlementDateExpression,
  });
  const optionList = toList(settlementOption);
  const statusList = toList(status);
  const gatewayStatuses = statusList.filter((s) => s !== "PAID");
  const includeGatewayAttempts =
    (optionList.length === 0 || optionList.includes("GATEWAY")) &&
    (statusList.length === 0 || gatewayStatuses.length > 0);
  const gatewayAttemptFilter = filterFor({
    q: search,
    studentIds,
    status: gatewayStatuses.length ? gatewayStatuses : undefined,
    dateBounds: bounds,
    dateExpression: gatewayDateExpression,
  });
  gatewayAttemptFilter.status = gatewayStatuses.length
    ? gatewayStatuses.length === 1
      ? gatewayStatuses[0]
      : { $in: gatewayStatuses }
    : { $ne: "PAID" };
  const populateStudent = {
    path: "student",
    select: "fullName studentProfile.studentId",
  };
  const populateRequest = {
    path: "request",
    select: "requestedHours items.code",
  };
  const settlementQuery = ExtraHoursSettlement.find(settlementFilter).sort({
    updatedAt: -1,
    _id: -1,
  });
  const gatewayAttemptQuery = includeGatewayAttempts
    ? GatewayAttempt.find(gatewayAttemptFilter).sort({
        updatedAt: -1,
        _id: -1,
      })
    : null;
  if (!all) {
    settlementQuery.limit(perSourceLimit);
    gatewayAttemptQuery?.limit(perSourceLimit);
  }
  const [settlementTotal, gatewayAttemptTotal, settlements, gatewayAttempts] =
    await Promise.all([
      ExtraHoursSettlement.countDocuments(settlementFilter),
      includeGatewayAttempts
        ? GatewayAttempt.countDocuments(gatewayAttemptFilter)
        : 0,
      settlementQuery.populate(populateStudent).populate(populateRequest).lean(),
      gatewayAttemptQuery
        ? gatewayAttemptQuery
            .populate(populateStudent)
            .populate(populateRequest)
            .lean()
        : [],
    ]);

  const sortedRecords = [
    ...settlements.map(rowFromSettlement),
    ...gatewayAttempts.map(rowFromGatewayAttempt),
  ]
    .sort((left, right) => {
      const dateOrder =
        new Date(right.date).getTime() - new Date(left.date).getTime();
      return dateOrder || right.id.localeCompare(left.id);
    });
  const records = all
    ? sortedRecords
    : sortedRecords.slice(offset, offset + limit);

  if (all) return records;
  return {
    data: records,
    meta: {
      page,
      limit,
      total: settlementTotal + gatewayAttemptTotal,
    },
  };
};

const listForExport = (actor, filters) => list(actor, filters, { all: true });

module.exports = { list, listForExport };
