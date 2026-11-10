const mongoose = require("mongoose");
const { CourseOffering, SlotGroup, Course, AcademicTerm, Schedule } = require("../models");
const { AdvisingWorkflowStatus } = require("../models/enums");
const AppError = require("../utils/AppError");

/**
 * Advising drafts are not yet active and are not shown to the student. They
 * do hold seats (a slot's seat is taken when a draft assigns it), so seat
 * checks that should ignore drafts subtract the drafts' holds.
 */
const DRAFT_STATUSES = [
  AdvisingWorkflowStatus.NOT_STARTED,
  AdvisingWorkflowStatus.DRAFT,
  AdvisingWorkflowStatus.REOPENED,
];

/**
 * An offering can't be unpublished while it would invalidate a schedule: a student holds a seat
 * in one of its slots (processed), or an active schedule (anything past draft) includes it.
 */
const assertCanUnpublish = async (offeringId) => {
  const [slots, activeSchedule] = await Promise.all([
    SlotGroup.find({ offering: offeringId }),
    Schedule.exists({
      "entries.offering": offeringId,
      workflowStatus: { $nin: DRAFT_STATUSES },
    }),
  ]);
  // Seats taken by advising drafts don't block: unpublishing deletes nothing,
  // and those drafts then show the course as unavailable until it is removed
  // (saving without it frees the seat). Any other seat, e.g. a normal
  // student's template or a processed schedule, still blocks.
  const assigned = slots.filter((slot) => slot.assignedCount > 0);
  const drafts = assigned.length
    ? await Schedule.find({
        reservedSlots: { $in: assigned.map((slot) => slot._id) },
        workflowStatus: { $in: DRAFT_STATUSES },
      })
        .select("reservedSlots")
        .lean()
    : [];
  const heldByDrafts = (slot) =>
    drafts.filter((d) =>
      (d.reservedSlots ?? []).some((id) => String(id) === String(slot._id)),
    ).length;
  if (
    activeSchedule ||
    assigned.some((slot) => slot.assignedCount > heldByDrafts(slot))
  ) {
    throw new AppError(
      "Cannot unpublish offering that is part of an active or processed schedule",
      400,
      "OFFERING_IN_USE",
    );
  }
};

/**
 * Check if a time range overlaps with an existing slot in the same term, room, and day.
 */
const checkSlotConflict = async (term, room, day, startTime, endTime, excludeSlotId = null) => {
  const query = {
    term,
    room,
    day,
    startTime: { $lt: endTime },
    endTime: { $gt: startTime }
  };
  
  if (excludeSlotId) {
    query._id = {
      $ne: mongoose.Types.ObjectId.isValid(excludeSlotId)
        ? new mongoose.Types.ObjectId(excludeSlotId)
        : excludeSlotId,
    };
  }

  const conflict = await SlotGroup.findOne(query);
  if (conflict) {
    throw new AppError(
      `Slot conflict detected in room ${room} on ${day} between ${conflict.startTime} and ${conflict.endTime}`,
      409
    );
  }
};

const createOffering = async (data, user) => {
  // ensure course and term exist
  const course = await Course.findById(data.course);
  if (!course) throw new AppError("Course not found", 404);
  
  const term = await AcademicTerm.findById(data.term);
  if (!term) throw new AppError("Term not found", 404);
  
  // check unique course + term
  const existing = await CourseOffering.findOne({ course: data.course, term: data.term });
  if (existing) {
    throw new AppError("Offering already exists for this course and term", 409);
  }

  const offering = await CourseOffering.create({
    ...data,
    createdBy: user,
    updatedBy: user,
  });

  if (typeof offering.populate === "function") {
    await offering.populate("course term instructors");
  }
  return offering;
};

const getOfferings = async (query = {}) => {
  const { limit = 10, page = 1, term, course, publicationStatus } = query;
  const skip = (page - 1) * limit;

  const filter = {};
  if (term) filter.term = term;
  if (course) filter.course = course;
  if (publicationStatus) filter.publicationStatus = publicationStatus;

  const results = await CourseOffering.find(filter)
    .populate("course", "code name lectureHours tutorialHours labHours courseType recommendedSemester creditHours")
    .populate("term", "academicYear season")
    .populate("instructors", "fullName email")
    .skip(skip)
    .limit(limit)
    .sort({ createdAt: -1 });

  const totalResults = await CourseOffering.countDocuments(filter);
  const totalPages = Math.ceil(totalResults / limit);

  const offeringIds = results.map((r) => r._id || r.id);
  let allSlots = [];
  try {
    const foundSlots = await SlotGroup.find({ offering: { $in: offeringIds } }).sort({
      day: 1,
      startTime: 1,
    });
    if (Array.isArray(foundSlots)) {
      allSlots = foundSlots;
    }
  } catch {
    allSlots = [];
  }

  const slotsByOffering = {};
  for (const slot of allSlots) {
    if (!slot || !slot.offering) continue;
    const offId = slot.offering.toString();
    if (!slotsByOffering[offId]) {
      slotsByOffering[offId] = [];
    }
    slotsByOffering[offId].push(slot);
  }

  const offeringsWithSlots = results.map((r) => {
    const obj = typeof r.toObject === "function" ? r.toObject() : { ...r };
    const idKey = (r._id || obj._id || "").toString();
    obj.slots = slotsByOffering[idKey] || [];
    return obj;
  });

  return {
    results: offeringsWithSlots,
    page: Number(page),
    limit: Number(limit),
    totalPages,
    totalResults,
  };
};

const getOfferingById = async (id) => {
  const offering = await CourseOffering.findById(id).populate("course term instructors");
  if (!offering) throw new AppError("Offering not found", 404);

  const slots = await SlotGroup.find({ offering: id });
  
  // Convert offering to plain object so we can attach slots
  const offeringObj = typeof offering.toObject === "function" ? offering.toObject() : { ...offering };
  offeringObj.slots = slots;
  
  return offeringObj;
};

const updateOffering = async (id, updateBody, user) => {
  const offering = await CourseOffering.findById(id);
  if (!offering) throw new AppError("Offering not found", 404);

  const currentCourseId = offering.course?._id || offering.course;
  const currentTermId = offering.term?._id || offering.term;
  const targetCourse = updateBody.course || currentCourseId;
  const targetTerm = updateBody.term || currentTermId;

  if (updateBody.publicationStatus === "UNPUBLISHED" && offering.publicationStatus === "PUBLISHED") {
    await assertCanUnpublish(id);
  }

  if (updateBody.course || updateBody.term) {
    const slots = await SlotGroup.find({ offering: id });
    const hasAssigned = slots.some(slot => slot.assignedCount > 0);
    if (hasAssigned) {
      throw new AppError("Cannot change course or term when students are assigned to slots", 400);
    }

    if (updateBody.course) {
      const course = await Course.findById(updateBody.course);
      if (!course) throw new AppError("Course not found", 404);
    }
    if (updateBody.term) {
      const term = await AcademicTerm.findById(updateBody.term);
      if (!term) throw new AppError("Term not found", 404);
    }

    const existing = await CourseOffering.findOne({
      _id: { $ne: id },
      course: targetCourse,
      term: targetTerm,
    });
    if (existing) {
      throw new AppError("Offering already exists for this course and term", 409);
    }

    if (updateBody.term && currentTermId && updateBody.term.toString() !== currentTermId.toString()) {
      await SlotGroup.updateMany({ offering: id }, { term: updateBody.term });
    }
  }

  Object.assign(offering, updateBody);
  offering.updatedBy = user;
  await offering.save();
  if (typeof offering.populate === "function") {
    await offering.populate("course term instructors");
  }
  return offering;
};

const deleteOffering = async (id) => {
  const offering = await CourseOffering.findById(id);
  if (!offering) throw new AppError("Offering not found", 404);

  const slots = await SlotGroup.find({ offering: id });
  const hasAssigned = slots.some(slot => slot.assignedCount > 0);
  if (hasAssigned) {
    throw new AppError("Cannot delete offering with assigned students in slots", 400);
  }

  await SlotGroup.deleteMany({ offering: id });
  await offering.deleteOne();
  return offering;
};

const publishOffering = async (id, publicationStatus, user) => {
  const offering = await CourseOffering.findById(id);
  if (!offering) throw new AppError("Offering not found", 404);

  if (publicationStatus === "UNPUBLISHED") {
    await assertCanUnpublish(id);
  }

  offering.publicationStatus = publicationStatus;
  offering.updatedBy = user;
  await offering.save();
  if (typeof offering.populate === "function") {
    await offering.populate("course term instructors");
  }
  return offering;
};

const createSlot = async (offeringId, data) => {
  const offering = await CourseOffering.findById(offeringId);
  if (!offering) throw new AppError("Offering not found", 404);

  const room = data.room.trim().toUpperCase();
  await checkSlotConflict(offering.term, room, data.day, data.startTime, data.endTime);

  let groupNumber = data.groupNumber;
  if (!groupNumber) {
    const lastSlot = await SlotGroup.findOne({ offering: offeringId, type: data.type }).sort({ groupNumber: -1 });
    groupNumber = lastSlot ? lastSlot.groupNumber + 1 : 1;
  }

  const existingSlot = await SlotGroup.findOne({ offering: offeringId, type: data.type, groupNumber });
  if (existingSlot) {
    throw new AppError("Slot with this type and groupNumber already exists for this offering", 409);
  }

  const slot = await SlotGroup.create({
    ...data,
    room,
    groupNumber,
    offering: offeringId,
    term: offering.term,
  });

  return slot;
};

const updateSlot = async (offeringId, slotId, updateBody) => {
  const slot = await SlotGroup.findOne({ _id: slotId, offering: offeringId });
  if (!slot) throw new AppError("Slot not found", 404);

  if (updateBody.maxCapacity !== undefined && updateBody.maxCapacity < slot.assignedCount) {
    throw new AppError(
      `Cannot reduce maxCapacity (${updateBody.maxCapacity}) below assignedCount (${slot.assignedCount})`,
      400
    );
  }

  if (updateBody.room) {
    updateBody.room = updateBody.room.trim().toUpperCase();
  }

  const room = updateBody.room || slot.room;
  const day = updateBody.day || slot.day;
  const startTime = updateBody.startTime || slot.startTime;
  const endTime = updateBody.endTime || slot.endTime;

  if (startTime >= endTime) {
    throw new AppError("endTime must be after startTime", 400);
  }

  const isScheduleChanged =
    (updateBody.room && updateBody.room !== slot.room) ||
    (updateBody.day && updateBody.day !== slot.day) ||
    (updateBody.startTime && updateBody.startTime !== slot.startTime) ||
    (updateBody.endTime && updateBody.endTime !== slot.endTime);

  if (isScheduleChanged) {
    await checkSlotConflict(slot.term, room, day, startTime, endTime, slotId);
  }
  
  if (updateBody.type || updateBody.groupNumber) {
    const type = updateBody.type || slot.type;
    let groupNumber = updateBody.groupNumber;

    if (!groupNumber) {
      if (updateBody.type && updateBody.type !== slot.type) {
        const isTaken = await SlotGroup.findOne({
          offering: offeringId,
          type,
          groupNumber: slot.groupNumber,
          _id: { $ne: slotId },
        });
        if (isTaken) {
          const lastSlot = await SlotGroup.findOne({
            offering: offeringId,
            type,
          }).sort({ groupNumber: -1 });
          groupNumber = lastSlot ? lastSlot.groupNumber + 1 : 1;
        } else {
          groupNumber = slot.groupNumber;
        }
      } else {
        groupNumber = slot.groupNumber;
      }
    }

    const existingSlot = await SlotGroup.findOne({ 
      offering: offeringId, 
      type, 
      groupNumber,
      _id: { $ne: slotId }
    });
    if (existingSlot) {
      throw new AppError("Slot with this type and groupNumber already exists for this offering", 409);
    }
    updateBody.groupNumber = groupNumber;
  }

  Object.assign(slot, updateBody);
  await slot.save();
  return slot;
};

const deleteSlot = async (offeringId, slotId) => {
  const slot = await SlotGroup.findOne({ _id: slotId, offering: offeringId });
  if (!slot) throw new AppError("Slot not found", 404);

  if (slot.assignedCount > 0) {
    throw new AppError("Cannot delete slot with assigned students", 400);
  }

  await slot.deleteOne();
  return slot;
};

const getInstructors = async () => {
  const { Instructor } = require("../models");
  return Instructor.find({ isActive: true }).sort({ fullName: 1 });
};

module.exports = {
  createOffering,
  getOfferings,
  getOfferingById,
  updateOffering,
  deleteOffering,
  publishOffering,
  createSlot,
  updateSlot,
  deleteSlot,
  getInstructors,
};
