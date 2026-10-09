const { AcademicTerm, Schedule, User } = require("../models");
const { Role } = require("../models/enums");

const getMyProfile = async (req, res) => {
  const { fullName, email, role, studentProfile } = req.user;
  const profile = { fullName, email, role };

  if (role === Role.STUDENT) {
    const currentAssignment = studentProfile.advisorHistory.find(
      (assignment) => !assignment.endedAt,
    );
    const now = new Date();
    const currentTerm = await AcademicTerm.findOne({
      termStart: { $lte: now },
      termEnd: { $gte: now },
    })
      .sort({ termStart: -1 })
      .select("_id")
      .exec();

    const [advisor, schedule] = await Promise.all([
      currentAssignment
        ? User.findById(currentAssignment.advisor)
            .select("fullName email")
            .lean()
            .exec()
        : null,
      currentTerm
        ? Schedule.findOne({ student: req.user._id, term: currentTerm._id })
            .select("workflowStatus")
            .lean()
            .exec()
        : null,
    ]);

    profile.student = {
      studentId: studentProfile.studentId,
      studentType: studentProfile.studentType,
      major: studentProfile.major,
      currentSemester: studentProfile.currentSemester,
      academicStanding: studentProfile.academicStanding,
      assignedAdvisor: advisor
        ? { fullName: advisor.fullName, email: advisor.email }
        : null,
      scheduleStatus: schedule?.workflowStatus ?? null,
    };
  }

  return res.json({ success: true, data: profile });
};

const getMyAdvisor = async (req, res) => {
  const { role, studentProfile } = req.user;

  if (role !== Role.STUDENT) {
    return res.status(403).json({
      success: false,
      error: { message: "Only students can view an assigned advisor.", code: "FORBIDDEN" },
    });
  }

  const currentAssignment = studentProfile.advisorHistory.find(
    (assignment) => !assignment.endedAt,
  );

  if (!currentAssignment) {
    return res.json({
      success: true,
      data: { advisor: null },
    });
  }

  const advisor = await User.findById(currentAssignment.advisor)
    .select("fullName email")
    .lean();

  return res.json({
    success: true,
    data: {
      advisor: {
        fullName: advisor.fullName,
        email: advisor.email,
      },
    },
  });
};

module.exports = { getMyProfile, getMyAdvisor };
