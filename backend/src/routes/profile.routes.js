const router = require("express").Router();
const authMiddleware = require("../middleware/auth.middleware");
const profileController = require("../controllers/profile.controller");

router.get("/me", authMiddleware, profileController.getMyProfile);

router.get(
  "/me/advisor",
  authMiddleware,
  profileController.getMyAdvisor,
);

module.exports = router;
