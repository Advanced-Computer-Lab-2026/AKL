/**
 * @file peerTutoring.validator.js
 * @description zod schemas for the peer tutoring API (/api/peer-tutoring).
 */

const { z } = require("zod");
const { PeerSessionMode, PeerTutorOfferStatus, StudyPartnerStatus } = require("../models/enums");
const { objectId: rawObjectId, paginationQuery } = require("./common");

/** Ids are compared as strings, so store them the way MongoDB prints them. */
const objectId = (label) => rawObjectId(label).transform((value) => value.toLowerCase());

/** "" means "no filter", so a cleared form field never turns into a 400. */
const optional = (schema) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const description = z
  .string({ error: "Describe what you can help with" })
  .trim()
  .min(20, "Write at least 20 characters about what you can help with")
  .max(1000, "Keep it under 1000 characters");

/** GET /tutors and GET /sessions. */
const listQuerySchema = z.object({
  course: optional(objectId("Course")),
  q: optional(z.string().trim().max(100, "Search must be at most 100 characters")),
  ...paginationQuery,
});

/** PUT /profile. */
const profileSchema = z.strictObject({
  seekingCourseIds: z
    .array(objectId("Course"))
    .max(10, "Choose at most 10 courses")
    .transform((ids) => [...new Set(ids)]),
  isPartnerVisible: z.boolean({ error: "Say whether other students can find you" }),
  bio: z.string().trim().max(500, "Keep your introduction under 500 characters").default(""),
});

/** POST /offers: an application to tutor a course, for a coordinator to approve. */
const createOfferSchema = z.strictObject({
  courseId: objectId("Course"),
  description,
  showGrade: z.boolean().default(false),
  qualifications: z
    .string({ error: "Tell the coordinator why you're a good fit" })
    .trim()
    .min(30, "Write at least 30 characters about why you're a good fit")
    .max(1000, "Keep it under 1000 characters"),
  experience: z.string().trim().max(500, "Keep it under 500 characters").default(""),
});

/** PATCH /offers/:offerId. */
const updateOfferSchema = z
  .strictObject({
    description: description.optional(),
    showGrade: z.boolean().optional(),
    /** Only pausing and resuming: approval is the coordinator's. */
    status: z.enum([PeerTutorOfferStatus.ACTIVE, PeerTutorOfferStatus.PAUSED]).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: "Nothing to change" });

const title = z
  .string({ error: "Give the session a title" })
  .trim()
  .min(3, "The title needs at least 3 characters")
  .max(120, "Keep the title under 120 characters");
const sessionDescription = z.string().trim().max(1000, "Keep the description under 1000 characters");
const location = z
  .string({ error: "Say where the session is" })
  .trim()
  .min(2, "Say where the session is")
  .max(300, "Keep the location under 300 characters");
const capacity = z.coerce
  .number({ error: "Capacity must be a number" })
  .int("Capacity must be a whole number")
  .min(1, "At least one seat")
  .max(50, "At most 50 seats");
const mode = z.enum(Object.values(PeerSessionMode), { error: "Choose in person or online" });

/** An online session's location must be a link students can open. */
const checkLocation = (body, ctx) => {
  if (body.mode !== PeerSessionMode.ONLINE || body.location === undefined) return;
  let url = null;
  try {
    url = new URL(body.location);
  } catch {
    url = null;
  }
  if (!url || url.protocol !== "https:") {
    ctx.addIssue({
      code: "custom",
      path: ["location"],
      message: "An online session needs a meeting link starting with https://",
    });
  }
};

/** POST /sessions. */
const createSessionSchema = z
  .strictObject({
    offerId: objectId("Tutor offer"),
    title,
    description: sessionDescription.default(""),
    startsAt: z.iso.datetime({ offset: true, error: "Choose a valid start date and time" }),
    durationMinutes: z.coerce
      .number({ error: "Choose a length" })
      .int()
      .min(30, "A session is at least 30 minutes")
      .max(240, "A session is at most 4 hours")
      .refine((minutes) => minutes % 15 === 0, "Use steps of 15 minutes"),
    mode,
    location,
    capacity,
  })
  .superRefine(checkLocation);

/** PATCH /sessions/:sessionId. The time can't change: cancel and schedule a new one instead. */
const updateSessionSchema = z
  .strictObject({
    title: title.optional(),
    description: sessionDescription.optional(),
    mode: mode.optional(),
    location: location.optional(),
    capacity: capacity.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: "Nothing to change" })
  .refine((body) => body.mode === undefined || body.location !== undefined, {
    message: "Changing between in person and online needs a new location",
    path: ["location"],
  })
  .superRefine(checkLocation);

/** POST /sessions/:sessionId/cancel. */
const cancelSessionSchema = z.strictObject({
  reason: z.string().trim().max(500, "Keep the reason under 500 characters").optional(),
});

/** PUT /sessions/:sessionId/review. */
const reviewSchema = z.strictObject({
  rating: z
    .number({ error: "Choose from 1 to 5 stars" })
    .int("Choose from 1 to 5 stars")
    .min(1, "Choose from 1 to 5 stars")
    .max(5, "Choose from 1 to 5 stars"),
  comment: z.string().trim().max(1000, "Keep the comment under 1000 characters").default(""),
});

/** POST /partners/requests. */
const partnerRequestSchema = z
  .strictObject({
    recipientId: objectId("Student"),
    offeredCourseId: objectId("The course you explain"),
    wantedCourseId: objectId("The course they explain"),
    message: z.string().trim().max(500, "Keep the message under 500 characters").default(""),
  })
  .refine((body) => body.offeredCourseId !== body.wantedCourseId, {
    message: "Choose two different courses: one you explain and one they explain",
    path: ["wantedCourseId"],
  });

/** POST /partners/requests/:requestId/respond. */
const partnerResponseSchema = z.strictObject({
  decision: z.enum([StudyPartnerStatus.ACCEPTED, StudyPartnerStatus.DECLINED], {
    error: "Decision must be ACCEPTED or DECLINED",
  }),
});

/** GET /tutor-applications (Coordinator). APPROVED covers active and paused offers. */
const APPLICATION_FILTERS = ["PENDING", "APPROVED", "REJECTED", "ALL"];
const applicationListQuerySchema = z.object({
  status: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.enum(APPLICATION_FILTERS).default("PENDING"),
  ),
  q: optional(z.string().trim().max(100, "Search must be at most 100 characters")),
  ...paginationQuery,
});

/** POST /tutor-applications/:offerId/decision: a reason is required to reject. */
const applicationDecisionSchema = z
  .strictObject({
    decision: z.enum(["APPROVED", "REJECTED"], { error: "Approve or reject the request" }),
    note: z.string().trim().max(500, "Keep the note under 500 characters").default(""),
  })
  .superRefine((body, ctx) => {
    if (body.decision === "REJECTED" && body.note.length < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["note"],
        message: "Give the student a reason, so they know what to improve",
      });
    }
  });

module.exports = {
  listQuerySchema,
  profileSchema,
  createOfferSchema,
  updateOfferSchema,
  createSessionSchema,
  updateSessionSchema,
  cancelSessionSchema,
  reviewSchema,
  partnerRequestSchema,
  partnerResponseSchema,
  applicationListQuerySchema,
  applicationDecisionSchema,
};
