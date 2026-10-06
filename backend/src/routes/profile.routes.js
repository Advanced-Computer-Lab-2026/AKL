const router = require("express").Router();
const authMiddleware = require("../middleware/auth.middleware");
const profileController = require("../controllers/profile.controller");

router.get("/me", authMiddleware, profileController.getMyProfile);

module.exports = router;
