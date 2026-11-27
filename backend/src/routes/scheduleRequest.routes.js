const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const role = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const V = require("../validators/scheduleRequest.validator");
const swaps = require("../services/scheduleSwapRequest.service");
const changes = require("../services/slotChangeRequest.service");
const student = role("STUDENT");
const staff = role("ADVISOR", "COORDINATOR");
const send = (work, status = 200) =>
  asyncHandler(async (req, res) =>
    res.status(status).json({ success: true, data: await work(req) }),
  );
router.get("/schedules/me/updates", asyncHandler(authenticate), student, (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  const unsubscribe = require("../services/scheduleUpdates.service").subscribe(res);
  res.write("event: schedule-updated\ndata: {}\n\n");
  const heartbeat = setInterval(() => res.write(": keep-alive\n\n"), 15000);
  res.on("close", () => { clearInterval(heartbeat); unsubscribe(); });
});
router.use(
  [
    "/schedules/me/swap-requests",
    "/schedules/me/change-requests",
    "/schedule-change-requests",
  ],
  asyncHandler(authenticate),
);
router.get(
  "/schedules/me/swap-requests/context",
  student,
  send((req) => swaps.context(req.user)),
);
router.get(
  "/schedules/me/swap-requests/open",
  student,
  send((req) => swaps.listOpen(req.user)),
);
router.get(
  "/schedules/me/swap-requests",
  student,
  send((req) => swaps.history(req.user)),
);
router.post(
  "/schedules/me/swap-requests",
  student,
  validate(V.swap),
  send((req) => swaps.create(req.user, req.body.desiredTutorialAssignments), 201),
);
router.get(
  "/schedules/me/swap-requests/:requestId/compare",
  student, validate(V.id, "params"),
  send((req) => swaps.compare(req.user, req.params.requestId)),
);
router.post(
  "/schedules/me/swap-requests/:requestId/verify",
  student, validate(V.id, "params"),
  send((req) => swaps.verify(req.user, req.params.requestId)),
);
router.post(
  "/schedules/me/swap-requests/:requestId/ignore",
  student, validate(V.id, "params"),
  send((req) => swaps.ignore(req.user, req.params.requestId)),
);
router.post(
  "/schedules/me/swap-requests/:requestId/complete",
  student,
  validate(V.id, "params"),
  validate(V.swapComplete),
  send((req) => swaps.complete(req.user, req.params.requestId, req.body.comparisonVersion)),
);
router.post(
  "/schedules/me/swap-requests/:requestId/withdraw",
  student,
  validate(V.id, "params"),
  send((req) => swaps.withdraw(req.user, req.params.requestId)),
);
router.get(
  "/schedules/me/change-requests",
  student,
  send((req) => changes.list(req.user)),
);
router.post(
  "/schedules/me/change-requests",
  student,
  validate(V.change),
  send((req) => changes.create(req.user, req.body), 201),
);
router.post(
  "/schedules/me/change-requests/:requestId/withdraw",
  student,
  validate(V.id, "params"),
  send((req) => changes.withdraw(req.user, req.params.requestId)),
);
router.get(
  "/students/:studentId/schedule/change-requests",
  asyncHandler(authenticate),
  staff,
  send((req) => changes.list(req.user, req.params.studentId)),
);
router.post(
  "/schedule-change-requests/:requestId/decision",
  staff,
  validate(V.id, "params"),
  validate(V.decision),
  send((req) => changes.decide(req.user, req.params.requestId, req.body)),
);
module.exports = router;
