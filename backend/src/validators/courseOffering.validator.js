const { z } = require("zod");
const { objectId, paginationQuery } = require("./common");
const enums = require("../models/enums");

const eligibleGroupSchema = z.object({
  major: z.enum(Object.values(enums.Major)),
  semester: z.number().int().min(1).max(10),
});

const createOffering = z.object({
  body: z.object({
    course: objectId("course"),
    term: objectId("term"),
    instructors: z.array(objectId("instructor")).optional(),
    eligibleGroups: z.array(eligibleGroupSchema).optional(),
    publicationStatus: z.enum(Object.values(enums.PublicationStatus)).optional(),
  }),
});

const updateOffering = z.object({
  params: z.object({ id: objectId("id") }),
  body: z.object({
    course: objectId("course").optional(),
    term: objectId("term").optional(),
    instructors: z.array(objectId("instructor")).optional(),
    eligibleGroups: z.array(eligibleGroupSchema).optional(),
    publicationStatus: z.enum(Object.values(enums.PublicationStatus)).optional(),
  }),
});

const getOfferings = z.object({
  query: z.object({
    term: objectId("term").optional(),
    course: objectId("course").optional(),
    publicationStatus: z.enum(Object.values(enums.PublicationStatus)).optional(),
    ...paginationQuery
  }),
});

const publishOffering = z.object({
  params: z.object({ id: objectId("id") }),
  body: z.object({
    publicationStatus: z.enum(Object.values(enums.PublicationStatus)),
  }),
});

const createSlot = z.object({
  params: z.object({ id: objectId("id") }),
  body: z.object({
    type: z.enum(Object.values(enums.SlotType)),
    groupNumber: z.number().int().min(1).optional(),
    day: z.enum(Object.values(enums.Day)),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    room: z.string().min(1),
    maxCapacity: z.number().int().min(1),
  }).refine((data) => data.startTime < data.endTime, {
    message: "endTime must be after startTime",
    path: ["endTime"],
  }),
});

const updateSlot = z.object({
  params: z.object({
    id: objectId("id"),
    slotId: objectId("slotId"),
  }),
  body: z.object({
    type: z.enum(Object.values(enums.SlotType)).optional(),
    groupNumber: z.number().int().min(1).optional(),
    day: z.enum(Object.values(enums.Day)).optional(),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    room: z.string().min(1).optional(),
    maxCapacity: z.number().int().min(1).optional(),
  }).refine((data) => {
    if (data.startTime && data.endTime) return data.startTime < data.endTime;
    return true;
  }, {
    message: "endTime must be after startTime",
    path: ["endTime"],
  }),
});

const getSlot = z.object({
  params: z.object({
    id: objectId("id"),
    slotId: objectId("slotId"),
  }),
});

module.exports = {
  createOffering,
  updateOffering,
  getOfferings,
  publishOffering,
  createSlot,
  updateSlot,
  getSlot
};
