const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  Course: { findById: jest.fn() },
  AcademicTerm: { findById: jest.fn() },
  CourseOffering: {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    countDocuments: jest.fn(),
  },
  SlotGroup: {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    deleteMany: jest.fn(),
  },
  Instructor: {
    find: jest.fn(),
  }
}));

const query = (items) => {
  let skipped = 0;
  let limited = Infinity;
  const q = {
    populate: () => q,
    select: () => q,
    sort: () => q,
    lean: () => q,
    skip: (n) => ((skipped = n), q),
    limit: (n) => ((limited = n), q),
    then: (resolve, reject) =>
      Promise.resolve(Array.isArray(items) ? items.slice(skipped, skipped + limited) : items).then(
        resolve,
        reject,
      ),
  };
  return q;
};

const users = {
  admin: { _id: "ad", role: "ADMINISTRATOR", isActive: true },
  student: { _id: "5e", role: "STUDENT", isActive: true },
};
const oid = (user) => "64b0000000000000000000" + user._id;
const bearer = (user) => ({
  Authorization: `Bearer ${jwt.sign({ sub: oid(user), role: user.role }, process.env.JWT_SECRET)}`,
});

const id = (n) => `64b0000000000000000c${String(n).padStart(4, "0")}`;
const TERM_ID = id(1);
const COURSE_ID = id(2);
const OFFERING_ID = id(3);
const SLOT_ID = id(4);

describe("Course Offerings API", () => {
  let app;
  let models;

  beforeAll(() => {
    app = require("../src/app");
    models = require("../src/models");
  });

  beforeEach(() => {
    jest.resetAllMocks();
    models.User.findById.mockImplementation((id) => {
      const user = Object.values(users).find((u) => oid(u) === id);
      return query(user);
    });
  });

  describe("POST /api/course-offerings", () => {
    const validPayload = {
      course: COURSE_ID,
      term: TERM_ID
    };

    it("should create offering if admin", async () => {
      models.Course.findById.mockReturnValue(query({ _id: COURSE_ID }));
      models.AcademicTerm.findById.mockReturnValue(query({ _id: TERM_ID }));
      models.CourseOffering.findOne.mockReturnValue(query(null));
      models.CourseOffering.create.mockImplementation(data => Promise.resolve({ _id: OFFERING_ID, ...data }));

      const res = await request(app)
        .post("/api/course-offerings")
        .set(bearer(users.admin))
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.data.course).toBe(COURSE_ID);
    });

    it("should reject if student", async () => {
      const res = await request(app)
        .post("/api/course-offerings")
        .set(bearer(users.student))
        .send(validPayload);

      expect(res.status).toBe(403);
    });

    it("should reject if offering exists", async () => {
      models.Course.findById.mockReturnValue(query({ _id: COURSE_ID }));
      models.AcademicTerm.findById.mockReturnValue(query({ _id: TERM_ID }));
      models.CourseOffering.findOne.mockReturnValue(query({ _id: OFFERING_ID }));

      const res = await request(app)
        .post("/api/course-offerings")
        .set(bearer(users.admin))
        .send(validPayload);

      expect(res.status).toBe(409);
    });
  });

  describe("GET /api/course-offerings", () => {
    it("should get paginated offerings", async () => {
      models.CourseOffering.find.mockReturnValue(query([{ _id: OFFERING_ID }]));
      models.CourseOffering.countDocuments.mockReturnValue(query(1));
      models.SlotGroup.find.mockReturnValue(query([]));

      const res = await request(app)
        .get("/api/course-offerings")
        .set(bearer(users.admin));

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe("GET /api/course-offerings/instructors", () => {
    it("should get active instructors", async () => {
      models.Instructor.find.mockReturnValue(query([{ fullName: "Dr. Slim" }]));
      const res = await request(app)
        .get("/api/course-offerings/instructors")
        .set(bearer(users.admin));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data[0].fullName).toBe("Dr. Slim");
    });
  });

  describe("GET /api/course-offerings/:id", () => {
    it("should get offering by id with slots", async () => {
      const mockOffering = {
        _id: OFFERING_ID,
        toObject: () => ({ _id: OFFERING_ID })
      };
      models.CourseOffering.findById.mockReturnValue(query(mockOffering));
      models.SlotGroup.find.mockReturnValue(query([{ _id: SLOT_ID }]));

      const res = await request(app)
        .get(`/api/course-offerings/${OFFERING_ID}`)
        .set(bearer(users.admin));

      expect(res.status).toBe(200);
      expect(res.body.data._id).toBe(OFFERING_ID);
      expect(res.body.data.slots.length).toBe(1);
    });
  });

  describe("PUT /api/course-offerings/:id/publish", () => {
    it("should publish offering", async () => {
      const mockOffering = { _id: OFFERING_ID, publicationStatus: "UNPUBLISHED", save: jest.fn() };
      models.CourseOffering.findById.mockReturnValue(query(mockOffering));

      const res = await request(app)
        .put(`/api/course-offerings/${OFFERING_ID}/publish`)
        .set(bearer(users.admin))
        .send({ publicationStatus: "PUBLISHED" });

      expect(res.status).toBe(200);
      expect(mockOffering.publicationStatus).toBe("PUBLISHED");
      expect(mockOffering.save).toHaveBeenCalled();
    });

    it("should reject unpublish if students assigned", async () => {
      const mockOffering = { _id: OFFERING_ID, publicationStatus: "PUBLISHED" };
      models.CourseOffering.findById.mockReturnValue(query(mockOffering));
      models.SlotGroup.find.mockReturnValue(query([{ _id: SLOT_ID, assignedCount: 1 }]));

      const res = await request(app)
        .put(`/api/course-offerings/${OFFERING_ID}/publish`)
        .set(bearer(users.admin))
        .send({ publicationStatus: "UNPUBLISHED" });

      expect(res.status).toBe(400);
    });
  });

  describe("DELETE /api/course-offerings/:id", () => {
    it("should delete offering if no students assigned", async () => {
      const mockOffering = { _id: OFFERING_ID, deleteOne: jest.fn() };
      models.CourseOffering.findById.mockReturnValue(query(mockOffering));
      models.SlotGroup.find.mockReturnValue(query([{ _id: SLOT_ID, assignedCount: 0 }]));

      const res = await request(app)
        .delete(`/api/course-offerings/${OFFERING_ID}`)
        .set(bearer(users.admin));

      expect(res.status).toBe(200);
      expect(models.SlotGroup.deleteMany).toHaveBeenCalled();
      expect(mockOffering.deleteOne).toHaveBeenCalled();
    });

    it("should reject delete if students assigned", async () => {
      const mockOffering = { _id: OFFERING_ID };
      models.CourseOffering.findById.mockReturnValue(query(mockOffering));
      models.SlotGroup.find.mockReturnValue(query([{ _id: SLOT_ID, assignedCount: 1 }]));

      const res = await request(app)
        .delete(`/api/course-offerings/${OFFERING_ID}`)
        .set(bearer(users.admin));

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/course-offerings/:id/slots", () => {
    const validSlotPayload = {
      type: "LECTURE",
      groupNumber: 1,
      day: "MONDAY",
      startTime: "09:00",
      endTime: "10:30",
      room: "H20",
      maxCapacity: 50
    };

    it("should create slot", async () => {
      models.CourseOffering.findById.mockReturnValue(query({ _id: OFFERING_ID, term: TERM_ID }));
      models.SlotGroup.findOne.mockReturnValue(query(null)); // No conflict
      models.SlotGroup.create.mockImplementation(data => Promise.resolve({ _id: SLOT_ID, ...data }));

      const res = await request(app)
        .post(`/api/course-offerings/${OFFERING_ID}/slots`)
        .set(bearer(users.admin))
        .send(validSlotPayload);

      expect(res.status).toBe(201);
      expect(res.body.data.room).toBe("H20");
    });

    it("should reject if conflict", async () => {
      models.CourseOffering.findById.mockReturnValue(query({ _id: OFFERING_ID, term: TERM_ID }));
      models.SlotGroup.findOne.mockReturnValue(query({ _id: "conflict_slot" })); // Conflict

      const res = await request(app)
        .post(`/api/course-offerings/${OFFERING_ID}/slots`)
        .set(bearer(users.admin))
        .send(validSlotPayload);

      expect(res.status).toBe(409);
    });
  });

  describe("PUT /api/course-offerings/:id/slots/:slotId", () => {
    const updatePayload = { maxCapacity: 10 };

    it("should update slot", async () => {
      const mockSlot = { _id: SLOT_ID, assignedCount: 5, save: jest.fn() };
      models.SlotGroup.findOne.mockReturnValueOnce(query(mockSlot)); // Slot
      models.SlotGroup.findOne.mockReturnValueOnce(query(null)); // No conflict

      const res = await request(app)
        .put(`/api/course-offerings/${OFFERING_ID}/slots/${SLOT_ID}`)
        .set(bearer(users.admin))
        .send(updatePayload);

      expect(res.status).toBe(200);
      expect(mockSlot.maxCapacity).toBe(10);
      expect(mockSlot.save).toHaveBeenCalled();
    });

    it("should reject reducing capacity below assigned", async () => {
      const mockSlot = { _id: SLOT_ID, assignedCount: 15 };
      models.SlotGroup.findOne.mockReturnValue(query(mockSlot));

      const res = await request(app)
        .put(`/api/course-offerings/${OFFERING_ID}/slots/${SLOT_ID}`)
        .set(bearer(users.admin))
        .send(updatePayload);

      expect(res.status).toBe(400);
    });

    it("should allow updating slot type", async () => {
      const mockSlot = { _id: SLOT_ID, type: "LECTURE", groupNumber: 1, assignedCount: 0, save: jest.fn() };
      models.SlotGroup.findOne.mockReturnValueOnce(query(mockSlot)); // Slot
      models.SlotGroup.findOne.mockReturnValueOnce(query(null)); // Check taken in new type
      models.SlotGroup.findOne.mockReturnValueOnce(query(null)); // No conflict in new type

      const res = await request(app)
        .put(`/api/course-offerings/${OFFERING_ID}/slots/${SLOT_ID}`)
        .set(bearer(users.admin))
        .send({ type: "TUTORIAL" });

      expect(res.status).toBe(200);
      expect(mockSlot.type).toBe("TUTORIAL");
      expect(mockSlot.save).toHaveBeenCalled();
    });
  });

  describe("DELETE /api/course-offerings/:id/slots/:slotId", () => {
    it("should delete slot if no students assigned", async () => {
      const mockSlot = { _id: SLOT_ID, assignedCount: 0, deleteOne: jest.fn() };
      models.SlotGroup.findOne.mockReturnValue(query(mockSlot));

      const res = await request(app)
        .delete(`/api/course-offerings/${OFFERING_ID}/slots/${SLOT_ID}`)
        .set(bearer(users.admin));

      expect(res.status).toBe(200);
      expect(mockSlot.deleteOne).toHaveBeenCalled();
    });

    it("should reject delete if students assigned", async () => {
      const mockSlot = { _id: SLOT_ID, assignedCount: 1 };
      models.SlotGroup.findOne.mockReturnValue(query(mockSlot));

      const res = await request(app)
        .delete(`/api/course-offerings/${OFFERING_ID}/slots/${SLOT_ID}`)
        .set(bearer(users.admin));

      expect(res.status).toBe(400);
    });
  });
});
