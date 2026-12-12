// Peer tutoring: the ranking and other pure rules, the request validators, and route access.
// Database behaviour (seats, races, reviews, partners) is in peerTutoring.integration.cjs.
const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn(), distinct: jest.fn() },
  // The assistant service reads this model's statics as soon as the app loads it.
  AssistantSession: {},
}));

const {
  averageRating,
  finalGrade,
  gradeLabel,
  overlaps,
  pairKey,
  rankScore,
  requireObjectId,
} = require("../src/utils/peerTutoring");
const schemas = require("../src/validators/peerTutoring.validator");

describe("tutor ranking", () => {
  test("a tutor with no reviews sits at the prior, between good and bad tutors", () => {
    expect(rankScore(0, 0)).toBe(3.5);
    expect(rankScore(10, 45)).toBeGreaterThan(rankScore(0, 0));
    expect(rankScore(10, 20)).toBeLessThan(rankScore(0, 0));
  });

  test("one 5-star review doesn't beat many near-perfect ones", () => {
    expect(rankScore(20, 96)).toBeGreaterThan(rankScore(1, 5));
  });

  test("more consistent good reviews rank higher than fewer at the same average", () => {
    expect(rankScore(12, 54)).toBeGreaterThan(rankScore(2, 9));
  });

  test("average is to one decimal, null without reviews", () => {
    expect(averageRating(3, 13)).toBe(4.3);
    expect(averageRating(0, 0)).toBeNull();
  });
});

describe("helpers", () => {
  test("a pair has one key whoever asked", () => {
    expect(pairKey("b", "a")).toBe(pairKey("a", "b"));
  });

  test("sessions that only touch don't overlap", () => {
    const at = (h) => new Date(2026, 11, 20, h);
    expect(overlaps(at(10), at(11), at(11), at(12))).toBe(false);
    expect(overlaps(at(10), at(12), at(11), at(13))).toBe(true);
    expect(overlaps(at(10), at(13), at(11), at(12))).toBe(true);
  });

  test("the final grade is the latest sitting, shown as on the transcript", () => {
    const results = [
      { grade: "F", recordedAt: "2026-01-10" },
      { grade: "Bp", recordedAt: "2026-02-10" },
    ];
    expect(gradeLabel(finalGrade(results))).toBe("B+");
    expect(gradeLabel("Am")).toBe("A-");
    expect(finalGrade([])).toBeNull();
  });

  test("ids are checked before reaching the database", () => {
    expect(() => requireObjectId("nope", "Session", "INVALID_SESSION_ID")).toThrow(
      expect.objectContaining({ statusCode: 400, code: "INVALID_SESSION_ID" }),
    );
    expect(requireObjectId("65c000000000000000000001", "Session", "X")).toBe("65c000000000000000000001");
  });
});

describe("validators", () => {
  const session = {
    offerId: "65c000000000000000000001",
    title: "Revision",
    startsAt: "2026-12-20T10:00:00+02:00",
    durationMinutes: 60,
    mode: "IN_PERSON",
    location: "C7.203",
    capacity: 10,
  };

  test("a valid session passes, with ids lower-cased", () => {
    const parsed = schemas.createSessionSchema.parse({ ...session, offerId: "65C000000000000000000001" });
    expect(parsed.offerId).toBe("65c000000000000000000001");
    expect(parsed.description).toBe("");
  });

  test.each([
    [{ durationMinutes: 50 }, "Use steps of 15 minutes"],
    [{ durationMinutes: 300 }, "A session is at most 4 hours"],
    [{ capacity: 0 }, "At least one seat"],
    [{ mode: "ONLINE", location: "meet.example.com" }, "meeting link"],
    [{ startsAt: "tomorrow" }, "valid start date"],
  ])("rejects %o", (change, message) => {
    const result = schemas.createSessionSchema.safeParse({ ...session, ...change });
    expect(result.success).toBe(false);
    expect(result.error.issues.map((i) => i.message).join(" ")).toContain(message);
  });

  test("a partner request needs two different courses", () => {
    const result = schemas.partnerRequestSchema.safeParse({
      recipientId: "65c000000000000000000001",
      offeredCourseId: "65c000000000000000000002",
      wantedCourseId: "65c000000000000000000002",
    });
    expect(result.success).toBe(false);
  });

  test("a review is 1 to 5 whole stars", () => {
    expect(schemas.reviewSchema.safeParse({ rating: 4.5 }).success).toBe(false);
    expect(schemas.reviewSchema.safeParse({ rating: 0 }).success).toBe(false);
    expect(schemas.reviewSchema.parse({ rating: 5 })).toEqual({ rating: 5, comment: "" });
  });

  test("an offer change must change something, and can only pause or resume", () => {
    expect(schemas.updateOfferSchema.safeParse({}).success).toBe(false);
    expect(schemas.updateOfferSchema.parse({ status: "PAUSED" })).toEqual({ status: "PAUSED" });
    expect(schemas.updateOfferSchema.safeParse({ status: "PENDING" }).success).toBe(false);
  });

  test("an application says why the student is a good fit", () => {
    const base = { courseId: "65c000000000000000000001", description: "Past papers and recursion." };
    const short = schemas.createOfferSchema.safeParse({ ...base, qualifications: "I passed it." });
    expect(short.error.issues[0].message).toContain("at least 30 characters");
    const parsed = schemas.createOfferSchema.parse({ ...base, qualifications: "  I got an A and explained it to my friends weekly.  " });
    expect(parsed).toMatchObject({ qualifications: "I got an A and explained it to my friends weekly.", experience: "", showGrade: false });
  });

  test("rejecting a tutoring request needs a reason; approving doesn't", () => {
    const reject = schemas.applicationDecisionSchema.safeParse({ decision: "REJECTED", note: " " });
    expect(reject.error.issues[0].path).toEqual(["note"]);
    expect(schemas.applicationDecisionSchema.parse({ decision: "APPROVED" })).toEqual({ decision: "APPROVED", note: "" });
    expect(schemas.applicationDecisionSchema.safeParse({ decision: "MAYBE" }).success).toBe(false);
    expect(schemas.applicationListQuerySchema.parse({ status: "" }).status).toBe("PENDING");
  });
});

describe("/api/peer-tutoring access", () => {
  const query = (result) => {
    const q = { select: () => q, lean: () => Promise.resolve(result) };
    return q;
  };
  const users = {
    "64b0000000000000000000a1": { role: "ADVISOR" },
    "64b0000000000000000000c1": { role: "COORDINATOR" },
    "64b0000000000000000000d1": { role: "ADMINISTRATOR" },
  };
  let app;

  beforeEach(() => {
    jest.isolateModules(() => {
      app = require("../src/app");
    });
    const models = require("../src/models");
    models.User.findById.mockImplementation((id) =>
      query(users[id] ? { _id: id, fullName: "Staff", isActive: true, ...users[id] } : null),
    );
  });

  const as = (id) =>
    request(app)
      .get("/api/peer-tutoring/tutors")
      .set("Authorization", `Bearer ${jwt.sign({ sub: id }, process.env.JWT_SECRET)}`);

  test("needs a session", async () => {
    expect((await request(app).get("/api/peer-tutoring/tutors")).status).toBe(401);
  });

  test.each(Object.keys(users))("staff account %s gets 403", async (id) => {
    const res = await as(id);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  test.each(["64b0000000000000000000a1", "64b0000000000000000000d1"])(
    "tutoring requests are for coordinators only (%s gets 403)",
    async (id) => {
      const res = await request(app)
        .get("/api/tutor-applications")
        .set("Authorization", `Bearer ${jwt.sign({ sub: id }, process.env.JWT_SECRET)}`);
      expect(res.status).toBe(403);
    },
  );
});
