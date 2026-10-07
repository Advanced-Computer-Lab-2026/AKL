/**
 * @file notification.routes.js
 * @description Authenticated notification endpoints.
 */

const router = require("express").Router();
const auth = require("../middleware/auth.middleware");
const asyncHandler = require("../utils/asyncHandler");
const {
  getNotifications,
  readNotification,
  readAllNotifications,
} = require("../controllers/notification.controller");

router.use(asyncHandler(auth));
router.get("/", asyncHandler(getNotifications));
router.patch("/read-all", asyncHandler(readAllNotifications));
router.patch("/:notificationId/read", asyncHandler(readNotification));

module.exports = router;
