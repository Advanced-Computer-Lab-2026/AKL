/** Ready-to-test scenarios for requirements 24 and 35-42. Test databases only. */
const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");
const env = require("../config/env");
const M = require("../models");
const {
  MOCK_COURSES,
  MOCK_SLOTS,
  MOCK_SLOT_GROUP_DEFAULTS,
} = require("./seedData");
const { buildCatalogue } = require("./seedCatalogue");
const { assignStudentToTemplate } = require("../services/schedule.service");
const swaps = require("../services/scheduleSwapRequest.service");
const changes = require("../services/slotChangeRequest.service");
const { SLOT_FIELDS } = require("../services/scheduleEntry.service");
const { creditHoursOf } = require("../utils/creditHours");
const manifestPath = path.resolve(
  __dirname,
  "../../../.cache/scheduling-demo.json",
);

async function main() {
  if (env.nodeEnv === "production")
    throw new Error("Demo seeding is disabled in production.");
  await mongoose.connect(env.mongodbUri);
  if (!mongoose.connection.name.toLowerCase().includes("test"))
    throw new Error("Demo data requires a database whose name contains test.");
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid")
    throw new Error(
      "Enable a MongoDB replica set before seeding transactional scenarios.",
    );
  // Upgrade the pre-group template index left by older development databases.
  await M.ScheduleTemplate.syncIndexes();
  // Replace the older one-pending-per-schedule index with one per held slot.
  await M.SlotChangeRequest.syncIndexes();
  await Promise.all(
    [
      M.ScheduleTemplate,
      M.GroupSchedule,
      M.ScheduleSwapRequest,
      M.SlotChangeRequest,
    ].map((model) => model.init()),
  );
  const emails = {
    admin: "karim.adel@guc.edu.eg",
    coordinator: "mona.hassan@guc.edu.eg",
    advisor: "nada.fawzy@guc.edu.eg",
    omar: "omar.khaled@student.guc.edu.eg",
    adam: "adam.mostafa@student.guc.edu.eg",
    ziad: "ziad.hossam@student.guc.edu.eg",
    tamer: "tamer.wael@student.guc.edu.eg",
    yara: "yara.magdy@student.guc.edu.eg",
  };
  const users = {};
  for (const [key, email] of Object.entries(emails)) {
    users[key] = await M.User.findOne({ email });
    if (!users[key])
      throw new Error(
        `Missing seed account: ${email}. Run the base seed first.`,
      );
  }
  const now = new Date();
  const term = await M.AcademicTerm.findOne({
    termStart: { $lte: now },
    termEnd: { $gte: now },
  }).sort({ termStart: -1 });
  if (!term) throw new Error("A current term is required for the demo.");
  term.set({ advisingDeadline: term.termEnd, swapDeadline: term.termEnd });
  await term.save();

  // Retire active requests belonging to these demo accounts before resetting their scenarios.
  const normalIds = [users.omar._id, users.adam._id, users.ziad._id];
  await M.ScheduleSwapRequest.updateMany(
    { student: { $in: normalIds }, status: "OPEN" },
    { $set: { status: "WITHDRAWN" } },
  );
  for (const actor of [users.tamer, users.yara]) {
    for (const request of await M.SlotChangeRequest.find({
      student: actor._id,
      status: "PENDING",
    }))
      await changes.withdraw(actor, request._id);
  }
  if (fs.existsSync(manifestPath)) {
    const old = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (old.database === mongoose.connection.name) {
      await M.ScheduleSwapRequest.deleteMany({
        _id: { $in: old.swapRequests || [] },
        student: { $in: normalIds },
      });
      await M.SlotChangeRequest.deleteMany({
        _id: { $in: old.slotChangeRequests || [] },
        student: { $in: [users.tamer._id, users.yara._id] },
      });
    }
  }

  const catalogue = buildCatalogue(
    MOCK_COURSES,
    MOCK_SLOTS,
    MOCK_SLOT_GROUP_DEFAULTS,
  );
  const groups = catalogue.groups.filter(
    (group) => group.major === "CS" && [3, 5].includes(group.semester),
  );
  const codes = new Set(
    groups.flatMap((group) => group.entries.map((entry) => entry.courseCode)),
  );
  const courses = new Map(),
    offerings = new Map(),
    slots = new Map(),
    templates = new Map();
  for (const data of MOCK_COURSES.filter((course) => codes.has(course.code))) {
    let course = await M.Course.findOne({
      code: data.code,
      recommendedSemester: data.recommendedSemester,
      majors: { $all: data.majors, $size: data.majors.length },
    });
    if (!course)
      course = await M.Course.create({ ...data, createdBy: users.admin._id });
    courses.set(data.code, course);
    const offering = await M.CourseOffering.findOneAndUpdate(
      { course: course._id, term: term._id },
      {
        $set: {
          publicationStatus: "PUBLISHED",
          eligibleGroups: [{ major: "CS", semester: data.recommendedSemester }],
        },
        $setOnInsert: { createdBy: users.admin._id },
      },
      { upsert: true, returnDocument: "after" },
    );
    offerings.set(data.code, offering);
  }
  const instructor = await M.Instructor.findOneAndUpdate(
    { email: "scheduling.demo@guc.edu.eg" },
    { $setOnInsert: { fullName: "Dr. Scheduling Demo" } },
    { upsert: true, returnDocument: "after" },
  );
  for (const offering of [...offerings.values()].slice(0, 2)) {
    if (
      !offering.instructors.some((id) => String(id) === String(instructor._id))
    ) {
      offering.instructors.push(instructor._id);
      await offering.save();
    }
  }
  for (const {
    courseCode,
    type,
    groupNumber,
    maxCapacity,
    ...when
  } of catalogue.slots.filter((slot) => codes.has(slot.courseCode))) {
    const slot = await M.SlotGroup.findOneAndUpdate(
      { offering: offerings.get(courseCode)._id, type, groupNumber },
      {
        $setOnInsert: { term: term._id, maxCapacity, ...when },
      },
      { upsert: true, returnDocument: "after" },
    );
    slots.set(`${courseCode}|${type}|${groupNumber}`, slot._id);
  }
  const toEntry = ({ courseCode, ...fields }) => {
    const entry = {
      course: courses.get(courseCode)._id,
      offering: offerings.get(courseCode)._id,
    };
    for (const [field, slot] of Object.entries(fields))
      if (slot)
        entry[field] = slots.get(
          `${slot.courseCode}|${slot.type}|${slot.groupNumber}`,
        );
    return entry;
  };
  for (const data of groups) {
    const group = await M.GroupSchedule.findOneAndUpdate(
      {
        term: term._id,
        major: data.major,
        semester: data.semester,
        groupNumber: data.groupNumber,
      },
      {
        $set: { entries: data.entries.map(toEntry) },
        $setOnInsert: { createdBy: users.coordinator._id },
      },
      { upsert: true, returnDocument: "after" },
    );
    for (const item of data.templates) {
      const template = await M.ScheduleTemplate.findOneAndUpdate(
        {
          groupSchedule: group._id,
          templateIdentifier: item.templateIdentifier,
        },
        {
          $set: {
            term: term._id,
            entries: item.entries.map(toEntry),
            publicationStatus: item.publicationStatus,
          },
          $setOnInsert: { createdBy: users.coordinator._id },
        },
        { upsert: true, returnDocument: "after" },
      );
      templates.set(
        `${data.semester}|${data.groupNumber}|${item.templateIdentifier}`,
        template,
      );
    }
  }
  for (const [key, group, tutorial] of [
    ["omar", 1, 1],
    ["adam", 2, 1],
    ["ziad", 2, 2],
  ]) {
    await assignStudentToTemplate(
      users.coordinator,
      users[key]._id,
      templates.get(`3|${group}|${tutorial}`)._id,
    );
    const schedule = await M.Schedule.findOne({
      student: users[key]._id,
      term: term._id,
    });
    schedule.workflowStatus = "SCHEDULE_ASSIGNED";
    await schedule.save();
    for (const entry of schedule.entries) {
      const course = await M.Course.findById(entry.course);
      await M.CourseEnrollment.updateOne(
        { student: users[key]._id, term: term._id, course: entry.course },
        { $set: { status: "IN_PROGRESS", creditHours: creditHoursOf(course) } },
        { upsert: true },
      );
    }
  }
  const manifest = {
    database: mongoose.connection.name,
    swapRequests: [],
    slotChangeRequests: [],
  };
  const withdrawn = await swaps.create(users.omar, [2]);
  manifest.swapRequests.push(String(withdrawn.id));
  await swaps.withdraw(users.omar, withdrawn.id);
  const completed = await swaps.create(users.omar, [2]);
  manifest.swapRequests.push(String(completed.id));
  await swaps.complete(users.adam, completed.id);
  await assignStudentToTemplate(
    users.coordinator,
    users.omar._id,
    templates.get("3|1|1")._id,
  );
  await assignStudentToTemplate(
    users.coordinator,
    users.adam._id,
    templates.get("3|2|1")._id,
  );
  const open = await swaps.create(users.omar, [2]);
  manifest.swapRequests.push(String(open.id));
  const sourceRequest = await M.ScheduleSwapRequest.findById(open.id).lean();
  const expired = await M.ScheduleSwapRequest.create({
    student: users.omar._id,
    term: term._id,
    schedule: sourceRequest.schedule,
    current: sourceRequest.current,
    desiredGroups: [2],
    courseCodes: sourceRequest.courseCodes,
    status: "EXPIRED",
    expiresAt: new Date(Date.now() - 86400000),
    createdAt: new Date(Date.now() - 86400000),
  });
  manifest.swapRequests.push(String(expired._id));

  const advisingTemplate = templates.get("5|1|1");
  for (const actor of [users.tamer, users.yara]) {
    const schedule =
      (await M.Schedule.findOne({ student: actor._id, term: term._id })) ||
      new M.Schedule({ student: actor._id, term: term._id });
    if (schedule.reservedSlots?.length)
      await M.SlotGroup.updateMany(
        { _id: { $in: schedule.reservedSlots }, assignedCount: { $gt: 0 } },
        { $inc: { assignedCount: -1 } },
      );
    schedule.set({
      scheduleType: "ADVISING",
      entries: advisingTemplate.entries.toObject(),
      workflowStatus: "READY_FOR_STUDENT_REVIEW",
      processedAt: undefined,
      processedBy: undefined,
      reservedSlots: [],
      createdBy: schedule.createdBy || users.advisor._id,
      updatedBy: users.advisor._id,
    });
    await schedule.save();
  }
  let tamerSchedule = await M.Schedule.findOne({
    student: users.tamer._id,
    term: term._id,
  });
  const entry = tamerSchedule.entries.find((item) => item.lectureSlot);
  if (!entry) throw new Error("The advising demo needs a lecture slot.");
  const replacement = await M.SlotGroup.findOneAndUpdate(
    { offering: entry.offering, type: "LECTURE", groupNumber: 900 },
    {
      $setOnInsert: {
        term: term._id,
        day: "FRIDAY",
        startTime: "13:30",
        endTime: "15:00",
        room: "Demo lecture room",
        maxCapacity: 50,
        assignedCount: 0,
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  async function newChange(note) {
    const current = await M.Schedule.findById(tamerSchedule._id);
    const item = current.entries.find(
      (item) => String(item.course) === String(entry.course),
    );
    const request = await changes.create(users.tamer, {
      courseId: item.course,
      componentType: "LECTURE",
      currentSlotId: item.lectureSlot,
      preferenceNote: `Demo: ${note}`,
    });
    manifest.slotChangeRequests.push(String(request._id));
    return request;
  }
  const removed = await newChange("withdrawal history example");
  await changes.withdraw(users.tamer, removed._id);
  const rejected = await newChange("prefer another lecture group");
  await changes.decide(users.advisor, rejected._id, {
    status: "REJECTED",
    response: "Demo response: keep the original lecture group.",
  });
  const approved = await newChange("prefer Friday afternoon");
  await changes.decide(users.advisor, approved._id, {
    status: "APPROVED",
    response: "Demo response: Friday afternoon approved.",
    replacementSlotId: replacement._id,
  });
  await newChange("pending request ready to withdraw, approve, or reject");

  // A later target with one existing offering makes skip-versus-copy easy to see.
  const target = await M.AcademicTerm.findOne({
    academicYear: term.academicYear,
    season: "SPRING",
  });
  if (target && target.termStart > term.termStart) {
    const first = offerings.values().next().value;
    await M.CourseOffering.findOneAndUpdate(
      { term: target._id, course: first.course },
      {
        $setOnInsert: {
          createdBy: users.admin._id,
          publicationStatus: "UNPUBLISHED",
          eligibleGroups: first.eligibleGroups.toObject(),
        },
      },
      { upsert: true },
    );
  }
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(
    JSON.stringify(
      {
        database: manifest.database,
        term: `${term.season} ${term.academicYear}`,
        normalStudents: {
          Omar: "Group 1, open swap",
          Adam: "Group 2, can complete Omar's swap",
          Ziad: "Group 2, can submit a new swap",
        },
        advisingStudents: {
          Tamer: "Pending, Approved, Rejected, Withdrawn requests",
          Yara: "Ready for Student Review; submit a new slot-change request",
        },
        copyTarget: target
          ? `${target.season} ${target.academicYear}`
          : "Create a later academic term",
        ...manifest,
      },
      null,
      2,
    ),
  );
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
