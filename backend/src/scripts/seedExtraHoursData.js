/** Isolated fixture for extra-hours integration tests and the additive demo seed. */
const M = require("../models");
const E = require("../models/enums");
const bcrypt = require("bcryptjs");
const seedExtraHours = async (password) => {
  const tag = "extra-hours-demo";
  const users = {};
  for (const [key, role, email] of [
    ["coordinator", E.Role.COORDINATOR, "hours.coordinator@guc.edu.eg"],
    ["advisor", E.Role.ADVISOR, "hours.advisor@guc.edu.eg"],
    ["student", E.Role.STUDENT, "hours.student@student.guc.edu.eg"],
    ["other", E.Role.STUDENT, "hours.other@student.guc.edu.eg"],
  ]) {
    let user = await M.User.findOne({ email });
    if (!user) {
      user = new M.User({
        email,
        fullName: `Extra Hours Demo ${key}`,
        role,
        isActive: true,
        passwordHash: await bcrypt.hash(password, 10),
        ...(role === E.Role.ADVISOR
          ? {
              advisorProfile: {
                advisingStatus: E.AdvisingStatus.ACTIVE,
                addedAt: new Date(),
                addedBy: users.coordinator._id,
              },
            }
          : {}),
        ...(role === E.Role.STUDENT
          ? {
              studentProfile: {
                studentId: key === "student" ? "99-90001" : "99-90002",
                studentType: E.StudentType.ADVISING,
                faculty: "MET",
                major: "CS",
                currentSemester: 8,
                academicStanding: E.AcademicStanding.GOOD_ACADEMIC_STANDING,
                gpa: 2,
                studyGroup: "T1",
                advisingReason: E.AdvisingReason.TRANSFER,
                advisorHistory: [
                  {
                    advisor: users.advisor._id,
                    assignedAt: new Date(),
                    assignedBy: users.coordinator._id,
                  },
                ],
              },
            }
          : {}),
      });
      await user.save();
    }
    users[key] = user;
  }
  const actor = users.coordinator._id;
  const now = new Date();
  const year = now.getUTCFullYear();
  // Use an existing current term so the demo follows the application's current-term resolver.
  let term = await M.AcademicTerm.findOne({
    termStart: { $lte: now },
    advisingDeadline: { $gt: now },
  }).sort({ termStart: -1 });
  if (!term) {
    term = await M.AcademicTerm.create({
      academicYear: `${year}-${year + 1}`,
      season: E.Season.WINTER,
      termStart: new Date(now.getTime() - 86400000),
      termEnd: new Date(now.getTime() + 120 * 86400000),
      teachingStart: now,
      teachingEnd: new Date(now.getTime() + 90 * 86400000),
      advisingDeadline: new Date(now.getTime() + 30 * 86400000),
      swapDeadline: new Date(now.getTime() + 30 * 86400000),
      createdBy: actor,
    });
  }
  const entries = [];
  let extra;
  for (let i = 0; i < 5; i++) {
    const code = `DEMO-HOURS-${i + 1}`;
    let course = await M.Course.findOne({ code });
    if (!course)
      course = await M.Course.create({
        code,
        name: `${tag} ${i === 4 ? "additional" : "base"} course ${i + 1}`,
        lectureHours: i === 4 ? 3 : 6,
        tutorialHours: 0,
        labHours: 0,
        courseType: E.CourseType.CORE,
        majors: ["CS"],
        recommendedSemester: 8,
        offeringSeasons: [term.season],
        isAvailable: true,
        createdBy: actor,
      });
    let offering = await M.CourseOffering.findOne({
      course: course._id,
      term: term._id,
    });
    if (!offering)
      offering = await M.CourseOffering.create({
        course: course._id,
        term: term._id,
        eligibleGroups: [{ major: "CS", semester: 8 }],
        publicationStatus: E.PublicationStatus.PUBLISHED,
        createdBy: actor,
      });
    let slot = await M.SlotGroup.findOne({ offering: offering._id });
    if (!slot)
      slot = await M.SlotGroup.create({
        offering: offering._id,
        term: term._id,
        type: E.SlotType.LECTURE,
        groupNumber: 1,
        day: ["SATURDAY", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY"][i],
        startTime: "08:00",
        endTime: "10:00",
        room: `DEMO-${i + 1}`,
        maxCapacity: 10,
        assignedCount: 0,
        createdBy: actor,
      });
    const entry = {
      offering: offering._id,
      course: course._id,
      lectureSlot: slot._id,
    };
    if (i === 4) extra = entry;
    else entries.push(entry);
  }
  let schedule = await M.Schedule.findOne({
    student: users.student._id,
    term: term._id,
  });
  if (!schedule)
    schedule = await M.Schedule.create({
      student: users.student._id,
      term: term._id,
      scheduleType: E.ScheduleType.ADVISING,
      workflowStatus: E.AdvisingWorkflowStatus.DRAFT,
      entries,
      createdBy: actor,
    });
  const wallet = await M.Wallet.findOne({ student: users.student._id });
  if (!wallet)
    await require("../services/walletTransaction.service").recordTransaction({
      studentId: users.student._id,
      type: E.WalletTxType.REFUND_CREDIT,
      amount: "10000.00",
    });
  await M.UniversityInstallment.updateOne(
    { reference: `${tag}-${term._id}` },
    {
      $setOnInsert: {
        student: users.student._id,
        dueDate: new Date(now.getTime() + 45 * 86400000),
        status: E.InstallmentStatus.OPEN,
      },
    },
    { upsert: true },
  );
  return { users, term, schedule, extra, entries };
};
module.exports = seedExtraHours;
