const asyncHandler = require("../utils/asyncHandler");
const studentService = require("../services/student.service");

const listStudents = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await studentService.listStudents(req.query)) });
});

const listAdvisorOptions = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await studentService.listAdvisorOptions() });
});

const getStudent = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await studentService.getStudent(req.params.studentId) });
});

const setAccountStatus = asyncHandler(async (req, res) => {
  const student = await studentService.setStudentAccountStatus(
    req.params.studentId,
    req.body.isActive,
  );
  res.json({ success: true, data: student });
});

module.exports = {
  listStudents,
  listAdvisorOptions,
  getStudent,
  setAccountStatus,
};
const assignAdvisor = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const { advisorEmail } = req.body;
  const coordinatorId = req.user._id;

  await studentService.assignAdvisor(studentId, advisorEmail, coordinatorId);

  return res.json({
    success: true,
    data: null,
  });
});

module.exports = { listStudents, getStudent, setAccountStatus, assignAdvisor };
