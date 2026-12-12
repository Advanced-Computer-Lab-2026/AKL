/**
 * @file roomReservation.service.js
 * @description Room reservations. A student asks for a room TYPE on a day and period of the
 * current week; the coordinator picks a room of that type for the student, or rejects the request
 * with a note. A room is free in a period when it is open then and no class uses it; each approved
 * request takes one seat or one station from the room it is given. Everything is keyed by week, so
 * the next week starts empty.
 */

const { Room, RoomRequest, SlotGroup, User } = require("../models");
const {
  RoomRequestReason,
  RoomRequestStatus,
  RoomType,
  Role,
} = require("../models/enums");
const {
  FULL_REASON,
  PERIODS,
  RESERVABLE_DAYS,
  ROOM_TYPES,
  WEEKLY_REQUEST_LIMIT,
} = require("../config/roomCatalogue");
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require("../config/constants");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");
const {
  emitRoomRequestActionRequiredNotification,
  emitRoomRequestDecisionNotification,
} = require("./notification.service");

const ACTIVE = Object.freeze([
  RoomRequestStatus.PENDING,
  RoomRequestStatus.APPROVED,
]);
const DAY_MS = 24 * 60 * 60 * 1000;
const CAIRO = "Africa/Cairo";
const WEEK_ORDER = Object.freeze({
  SATURDAY: 0,
  SUNDAY: 1,
  MONDAY: 2,
  TUESDAY: 3,
  WEDNESDAY: 4,
  THURSDAY: 5,
  FRIDAY: 6,
});

/* ------------------------------ Weeks and periods ------------------------------ */

/** The date, weekday and minute of the day in Cairo, where the university runs. */
const cairoClock = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAIRO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type).value;
  return {
    ymd: `${get("year")}-${get("month")}-${get("day")}`,
    day: get("weekday").toUpperCase(),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
};

const addDays = (ymd, days) => {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
};

/** The Saturday that starts the week containing `date`, as YYYY-MM-DD. */
const weekStartOf = (date = new Date()) => {
  const clock = cairoClock(date);
  return addDays(clock.ymd, -WEEK_ORDER[clock.day]);
};

const weekRange = (weekStart) => ({
  start: weekStart,
  end: addDays(weekStart, 5),
});

const toMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return hours * 60 + minutes;
};

const periodInfo = (period) => PERIODS[period - 1];

/** True when the period is already over (a period in progress can still be asked for). */
const hasPassed = (weekStart, day, period, now = new Date()) => {
  const clock = cairoClock(now);
  const current = weekStartOf(now);
  if (weekStart < current) return true;
  if (weekStart > current) return false;
  const dayDiff = WEEK_ORDER[day] - WEEK_ORDER[clock.day];
  if (dayDiff !== 0) return dayDiff < 0;
  return clock.minutes >= toMinutes(periodInfo(period).end);
};

const whenLabel = (day, period, roomType) => {
  const { start, end } = periodInfo(period);
  const dayName = `${day.charAt(0)}${day.slice(1).toLowerCase()}`;
  return `${dayName}, ${start} to ${end} (${ROOM_TYPES[roomType].label.toLowerCase()})`;
};

/* ------------------------------ Free rooms and capacity ------------------------------ */

const isOpen = (room, day, period) =>
  !room.openPeriods ||
  room.openPeriods.some((entry) => entry.day === day && entry.period === period);

/**
 * Everything needed to answer "what is free?" for one room type and week: the rooms, the periods
 * classes use them, and the seats or stations already given out. `cell(day, period)` lists the
 * rooms that are open and have no class then, each with what is left.
 */
const loadSnapshot = async (roomType, weekStart) => {
  const term = await getCurrentTerm();
  const roomQuery = { type: roomType };
  if (roomType === RoomType.LECTURE_ROOM) {
    roomQuery.name = { $regex: /^H\d+$/ };
  }
  const rooms = await Room.find(roomQuery).sort({ name: 1 }).lean();
  const [slots, approved] = await Promise.all([
    SlotGroup.find({ term: term._id, room: { $in: rooms.map((r) => r.name) } })
      .select("room day startTime endTime")
      .lean(),
    RoomRequest.aggregate([
      {
        $match: {
          roomType,
          weekStart,
          status: RoomRequestStatus.APPROVED,
          room: { $ne: null },
        },
      },
      {
        $group: {
          _id: { room: "$room", day: "$day", period: "$period" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const busy = new Set();
  for (const slot of slots) {
    const slotStart = toMinutes(slot.startTime);
    const slotEnd = toMinutes(slot.endTime);
    for (const { period, start, end } of PERIODS) {
      if (slotStart < toMinutes(end) && slotEnd > toMinutes(start)) {
        busy.add(`${slot.room}|${slot.day}|${period}`);
      }
    }
  }
  const used = new Map(
    approved.map(({ _id, count }) => [
      `${_id.room}|${_id.day}|${_id.period}`,
      count,
    ]),
  );
  const capacity = ROOM_TYPES[roomType].capacity;

  const cell = (day, period) => {
    const list = [];
    for (const room of rooms) {
      if (!isOpen(room, day, period)) continue;
      if (busy.has(`${room.name}|${day}|${period}`)) continue;
      const taken = used.get(`${room._id}|${day}|${period}`) ?? 0;
      list.push({
        id: String(room._id),
        name: room.name,
        used: taken,
        capacity,
        remaining: Math.max(0, capacity - taken),
      });
    }
    return {
      rooms: list,
      total: list.length * capacity,
      remaining: list.reduce((sum, room) => sum + room.remaining, 0),
    };
  };
  return { cell, capacity };
};

/** Snapshots are read once per type and week while a page of requests is built. */
const snapshotCache = () => {
  const cache = new Map();
  return (roomType, weekStart) => {
    const key = `${roomType}|${weekStart}`;
    if (!cache.has(key)) cache.set(key, loadSnapshot(roomType, weekStart));
    return cache.get(key);
  };
};

/* ------------------------------ Shaping ------------------------------ */

const populateRow = (query) =>
  query
    .populate({ path: "student", select: "fullName studentProfile.studentId" })
    .populate({ path: "room", select: "name" })
    .populate({ path: "decidedBy", select: "fullName" });

const toRow = (request, capacity = null) => ({
  id: String(request._id),
  student: request.student
    ? {
        id: String(request.student._id),
        fullName: request.student.fullName,
        studentId: request.student.studentProfile?.studentId ?? null,
      }
    : null,
  roomType: request.roomType,
  day: request.day,
  period: request.period,
  start: periodInfo(request.period).start,
  end: periodInfo(request.period).end,
  weekStart: request.weekStart,
  reason: request.reason,
  note: request.note,
  status: request.status,
  room: request.room
    ? { id: String(request.room._id), name: request.room.name }
    : null,
  decisionNote: request.decisionNote,
  autoRejected: request.autoRejected,
  decidedBy: request.decidedBy?.fullName ?? null,
  decidedAt: request.decidedAt ?? null,
  createdAt: request.createdAt,
  // What is left for the type in that period; the coordinator only, and only while it is pending.
  capacity,
});

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ------------------------------ Student ------------------------------ */

const countActiveThisWeek = (studentId, weekStart) =>
  RoomRequest.countDocuments({
    student: studentId,
    weekStart,
    status: { $in: ACTIVE },
  });

/**
 * The week's grid for one room type: for each day and period, whether the student can still ask
 * for a room of that type. Capacity and room names are never sent.
 */
const getAvailability = async (actor, roomType) => {
  const weekStart = weekStartOf();
  const [snapshot, mine, used] = await Promise.all([
    loadSnapshot(roomType, weekStart),
    RoomRequest.find({
      student: actor._id,
      weekStart,
      status: { $in: ACTIVE },
    })
      .select("day period")
      .lean(),
    countActiveThisWeek(actor._id, weekStart),
  ]);
  const requested = new Set(mine.map((r) => `${r.day}|${r.period}`));
  return {
    week: weekRange(weekStart),
    roomType,
    quota: { used, limit: WEEKLY_REQUEST_LIMIT },
    days: RESERVABLE_DAYS.map((day) => ({
      day,
      periods: PERIODS.map(({ period, start, end }) => {
        let state = "UNAVAILABLE";
        if (hasPassed(weekStart, day, period)) state = "PASSED";
        else if (requested.has(`${day}|${period}`)) state = "REQUESTED";
        else if (snapshot.cell(day, period).remaining > 0) state = "AVAILABLE";
        return { period, start, end, state };
      }),
    })),
  };
};

/**
 * Sends a room request.
 *
 * @throws {AppError} 409 PERIOD_PASSED, NOT_AVAILABLE, DUPLICATE_REQUEST, WEEKLY_LIMIT; 400 NOTE_REQUIRED.
 */
const createRequest = async (actor, { roomType, day, period, reason, note }) => {
  const trimmed = (note ?? "").trim();
  if (reason === RoomRequestReason.OTHER && !trimmed) {
    throw new AppError(
      "You must add a note explaining what you need the room for.",
      400,
      "NOTE_REQUIRED",
    );
  }
  const weekStart = weekStartOf();
  if (hasPassed(weekStart, day, period)) {
    throw new AppError(
      "That period is over. Choose a later one.",
      409,
      "PERIOD_PASSED",
    );
  }
  const snapshot = await loadSnapshot(roomType, weekStart);
  if (snapshot.cell(day, period).remaining < 1) {
    throw new AppError(
      "No room of this type is available then. Choose another time or room type.",
      409,
      "NOT_AVAILABLE",
    );
  }
  const duplicate = await RoomRequest.exists({
    student: actor._id,
    weekStart,
    day,
    period,
    status: { $in: ACTIVE },
  });
  if (duplicate) {
    throw new AppError(
      "You already have a request for that day and period.",
      409,
      "DUPLICATE_REQUEST",
    );
  }
  if ((await countActiveThisWeek(actor._id, weekStart)) >= WEEKLY_REQUEST_LIMIT) {
    throw new AppError(
      `You can have at most ${WEEKLY_REQUEST_LIMIT} room requests a week. Cancel a pending one or wait for next week.`,
      409,
      "WEEKLY_LIMIT",
    );
  }
  const request = await RoomRequest.create({
    student: actor._id,
    roomType,
    day,
    period,
    weekStart,
    reason,
    note: trimmed,
  });
  try {
    await emitRoomRequestActionRequiredNotification({
      student: actor,
      requestId: request._id,
      roomTypeLabel: ROOM_TYPES[roomType].label.toLowerCase(),
      when: whenLabel(day, period, roomType).replace(/ \(.*\)$/, ""),
    });
  } catch {
    // Notifications are best effort.
  }
  const populated = await populateRow(RoomRequest.findById(request._id)).lean();
  return { request: toRow(populated) };
};

/** The student's requests: this week's, or every week's with scope "all". */
const getMyRequests = async (actor, { scope = "week" } = {}) => {
  const weekStart = weekStartOf();
  const filter = { student: actor._id };
  if (scope !== "all") filter.weekStart = weekStart;
  const [requests, used] = await Promise.all([
    populateRow(RoomRequest.find(filter).sort({ createdAt: -1 })).lean(),
    countActiveThisWeek(actor._id, weekStart),
  ]);
  return {
    week: weekRange(weekStart),
    quota: { used, limit: WEEKLY_REQUEST_LIMIT },
    requests: requests.map((request) => toRow(request)),
  };
};

/**
 * A student takes back a request that is still pending.
 *
 * @throws {AppError} 404 REQUEST_NOT_FOUND; 409 NOT_PENDING.
 */
const cancelRequest = async (actor, id) => {
  const request = await RoomRequest.findOne({ _id: id, student: actor._id });
  if (!request) {
    throw new AppError("No room request found.", 404, "REQUEST_NOT_FOUND");
  }
  if (request.status !== RoomRequestStatus.PENDING) {
    throw new AppError(
      "Only a pending request can be cancelled.",
      409,
      "NOT_PENDING",
    );
  }
  request.status = RoomRequestStatus.CANCELLED;
  await request.save();
  const populated = await populateRow(RoomRequest.findById(id)).lean();
  return { request: toRow(populated) };
};

/* ------------------------------ Coordinator ------------------------------ */

/**
 * Every request of the current week by default, pending first; `scope: "all"` lists every week.
 * Each pending row carries what is left for its room type then.
 */
const listRequests = async ({
  scope = "week",
  status,
  roomType,
  day,
  reason,
  q,
  after,
  order = "newest",
  page = DEFAULT_PAGE,
  limit = DEFAULT_LIMIT,
} = {}) => {
  const filter = {};
  if (scope !== "all") filter.weekStart = weekStartOf();
  if (status?.length) filter.status = { $in: status };
  if (roomType) filter.roomType = roomType;
  if (day) filter.day = day;
  if (reason) filter.reason = reason;
  if (after) filter.createdAt = { $gte: new Date(`${after}T00:00:00+02:00`) };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    const users = await User.find({
      role: Role.STUDENT,
      $or: [
        { fullName: pattern },
        { email: pattern },
        { "studentProfile.studentId": pattern },
      ],
    })
      .select("_id")
      .lean();
    filter.student = { $in: users.map((u) => u._id) };
  }

  const direction = order === "oldest" ? 1 : -1;
  const [ids, total] = await Promise.all([
    RoomRequest.aggregate([
      { $match: filter },
      {
        $addFields: {
          pendingFirst: {
            $cond: [{ $eq: ["$status", RoomRequestStatus.PENDING] }, 0, 1],
          },
        },
      },
      { $sort: { pendingFirst: 1, createdAt: direction } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { _id: 1 } },
    ]),
    RoomRequest.countDocuments(filter),
  ]);
  const found = await populateRow(
    RoomRequest.find({ _id: { $in: ids.map((row) => row._id) } }),
  ).lean();
  const byId = new Map(found.map((request) => [String(request._id), request]));
  const snapshotFor = snapshotCache();

  const rows = [];
  for (const { _id } of ids) {
    const request = byId.get(String(_id));
    let capacity = null;
    if (request.status === RoomRequestStatus.PENDING) {
      const { cell } = await snapshotFor(request.roomType, request.weekStart);
      const { remaining, total: all } = cell(request.day, request.period);
      capacity = { remaining, total: all };
    }
    rows.push(toRow(request, capacity));
  }
  return {
    data: rows,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

/** The rooms of the requested type that are free then, with how much each has left. */
const getRoomsForRequest = async (id) => {
  const request = await RoomRequest.findById(id).lean();
  if (!request) {
    throw new AppError("No room request found.", 404, "REQUEST_NOT_FOUND");
  }
  const { cell } = await loadSnapshot(request.roomType, request.weekStart);
  return { rooms: cell(request.day, request.period).rooms };
};

const rejectOthersWhenFull = async (request, actor) => {
  const { cell } = await loadSnapshot(request.roomType, request.weekStart);
  if (cell(request.day, request.period).remaining > 0) return [];
  const others = await RoomRequest.find({
    _id: { $ne: request._id },
    roomType: request.roomType,
    weekStart: request.weekStart,
    day: request.day,
    period: request.period,
    status: RoomRequestStatus.PENDING,
  });
  const now = new Date();
  for (const other of others) {
    other.status = RoomRequestStatus.REJECTED;
    other.decisionNote = FULL_REASON;
    other.autoRejected = true;
    other.decidedAt = now;
    other.decidedBy = actor._id;
    await other.save();
    try {
      await emitRoomRequestDecisionNotification({
        studentId: other.student,
        decision: RoomRequestStatus.REJECTED,
        requestId: other._id,
        when: whenLabel(other.day, other.period, other.roomType),
        note: FULL_REASON,
      });
    } catch {
      // Notifications are best effort.
    }
  }
  return others.map((other) => String(other._id));
};

/**
 * Approves a pending request by giving the student a room, or rejects it with a note. Approving
 * takes one seat or station from that room; when that was the last one for the type, every other
 * pending request for the same period is rejected with the fixed "full" reason.
 *
 * @throws {AppError} 404 REQUEST_NOT_FOUND; 409 NOT_PENDING, ROOM_NOT_AVAILABLE; 400 NOTE_REQUIRED, ROOM_REQUIRED.
 */
const decideRequest = async (actor, id, { outcome, roomId, note = "" }) => {
  const request = await RoomRequest.findById(id).populate({
    path: "student",
    select: "studentProfile.studentType",
  });
  if (!request) {
    throw new AppError("No room request found.", 404, "REQUEST_NOT_FOUND");
  }
  if (request.status !== RoomRequestStatus.PENDING) {
    throw new AppError(
      "Only a pending request can be decided.",
      409,
      "NOT_PENDING",
    );
  }
  const trimmed = note.trim();
  let roomName = null;

  if (outcome === RoomRequestStatus.REJECTED) {
    if (!trimmed) {
      throw new AppError(
        "You must provide a reason so the student knows what to do next.",
        400,
        "NOTE_REQUIRED",
      );
    }
  } else {
    if (!roomId) {
      throw new AppError("Choose a room for the student.", 400, "ROOM_REQUIRED");
    }
    const { cell } = await loadSnapshot(request.roomType, request.weekStart);
    const room = cell(request.day, request.period).rooms.find(
      (entry) => entry.id === String(roomId),
    );
    if (!room || room.remaining < 1) {
      throw new AppError(
        "That room isn't free then, or it is full. Choose another room.",
        409,
        "ROOM_NOT_AVAILABLE",
      );
    }
    roomName = room.name;
    request.room = room.id;
  }

  request.status = outcome;
  request.decisionNote = trimmed;
  request.decidedBy = actor._id;
  request.decidedAt = new Date();
  await request.save();

  let autoRejected = [];
  if (outcome === RoomRequestStatus.APPROVED) {
    // Two approvals at once could overbook a room: take this one back if it did.
    const taken = await RoomRequest.countDocuments({
      room: request.room,
      weekStart: request.weekStart,
      day: request.day,
      period: request.period,
      status: RoomRequestStatus.APPROVED,
    });
    if (taken > ROOM_TYPES[request.roomType].capacity) {
      request.status = RoomRequestStatus.PENDING;
      request.room = undefined;
      request.decidedBy = undefined;
      request.decidedAt = undefined;
      await request.save();
      throw new AppError(
        "That room just filled up. Choose another room.",
        409,
        "ROOM_NOT_AVAILABLE",
      );
    }
    autoRejected = await rejectOthersWhenFull(request, actor);
  }

  try {
    const studentId = request.student?._id ?? request.student;
    const studentType = request.student?.studentProfile?.studentType;
    await emitRoomRequestDecisionNotification({
      studentId,
      studentType,
      decision: outcome,
      requestId: request._id,
      roomName,
      when: whenLabel(request.day, request.period, request.roomType),
      note: trimmed,
    });
  } catch (error) {
    console.error(
      `Failed to notify student about room request ${request._id}:`,
      error,
    );
  }
  const populated = await populateRow(RoomRequest.findById(id)).lean();
  return { request: toRow(populated), autoRejected };
};

/** The week's board for one room type: what is free and what is left in every period. */
const getBoard = async (roomType) => {
  const weekStart = weekStartOf();
  const { cell } = await loadSnapshot(roomType, weekStart);
  return {
    week: weekRange(weekStart),
    roomType,
    days: RESERVABLE_DAYS.map((day) => ({
      day,
      periods: PERIODS.map(({ period, start, end }) => {
        const { rooms, total, remaining } = cell(day, period);
        return { period, start, end, total, remaining, rooms };
      }),
    })),
  };
};

module.exports = {
  RoomType,
  weekStartOf,
  hasPassed,
  getAvailability,
  createRequest,
  getMyRequests,
  cancelRequest,
  listRequests,
  getRoomsForRequest,
  decideRequest,
  getBoard,
};
