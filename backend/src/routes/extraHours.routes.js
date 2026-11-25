const router = require("express").Router();
const auth = require("../middleware/auth.middleware");
const role = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const wrap = require("../utils/asyncHandler");
const E = require("../models/enums");
const V = require("../validators/extraHours.validator");
const C = require("../controllers/extraHours.controller");
router.use(wrap(auth));
router.use(
  role(
    E.Role.STUDENT,
    E.Role.ADVISOR,
    E.Role.COORDINATOR,
    E.Role.ADMINISTRATOR,
  ),
);
const route = (method, path, handler, schema) =>
  router[method](
    path,
    validate(V.params, "params"),
    ...(schema ? [validate(schema)] : []),
    wrap(handler),
  );
router.get("/", validate(V.query, "query"), wrap(C.list));
// Staff pick the student by name, email or student ID instead of pasting a record id.
router.get("/students", validate(V.studentSearch, "query"), wrap(C.students));
route("post", "/", C.create, V.create);
route("get", "/students/:studentId/options", C.options);
route("put", "/students/:studentId/assessment", C.assess, V.assessment);
route(
  "post",
  "/students/:studentId/installments",
  C.installment,
  V.installment,
);
route("post", "/students/:studentId/reopen", C.reopen, V.reason);
route("post", "/students/:studentId/process", C.process);
route("get", "/students/:studentId/validation", C.issues);
route("post", "/attempts/:attemptId/refresh", C.reconcile);
route("post", "/attempts/:attemptId/cancel", C.cancelCheckout);
route("get", "/:requestId", C.detail);
route("post", "/:requestId/decision", C.decide, V.decision);
route("post", "/:requestId/withdraw", C.withdraw);
route("post", "/:requestId/settle", C.settle, V.settle);
route("post", "/:requestId/cancel", C.cancel, V.reason);
route("post", "/:requestId/reversal", C.reverseCancelled, V.reason);
route("post", "/:requestId/checkout", C.checkout);
route("get", "/:requestId/receipt", C.receipt);
module.exports = router;
