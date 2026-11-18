const router = require("express").Router();
const AppError = require("../utils/AppError");

router.get("/health", (req, res) => res.json({ ok: true }));
router.all("/seed/adel-oda", async (req, res, next) => {
  try {
    const { seedAdelOdaData } = require("../scripts/seedAdelOda");
    const result = await seedAdelOdaData();
    res.json({ success: true, message: "Adel Oda seed refreshed successfully", data: result });
  } catch (err) {
    next(err);
  }
});
router.use("/extra-hours", require("./extraHours.routes"));
router.use("/auth", require("./auth.routes"));
router.use("/profile", require("./profile.routes"));
router.use("/students", require("./student.routes"));
router.use("/advisors", require("./advisor.routes"));
router.use("/advising-students", require("./advisingStudents.routes"));
router.use("/advisors", require("./advisor.routes"));
router.use("/graduation-plans", require("./graduationPlan.routes"));
router.use("/slot-change-requests", require("./slotChange.routes"));
router.use("/notifications", require("./notification.routes"));
router.use("/courses", require("./course.routes"));
router.use("/academic-terms", require("./academicTerm.routes"));
router.use("/", require("./schedule.routes"));
router.use("/course-offerings", require("./courseOffering.routes"));

router.use((req, res, next) => {
  next(new AppError("Route not found.", 404, "NOT_FOUND"));
});

module.exports = router;