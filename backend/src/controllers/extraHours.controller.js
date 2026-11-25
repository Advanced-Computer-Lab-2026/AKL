const service = require("../services/extraHours.service");
const support = require("../services/extraHoursSupport.service");
const gateway = require("../services/extraHoursGateway.service");
const lifecycle = require("../services/advisingLifecycle.service");
const send = (fn) => async (req, res) =>
  res.json({ success: true, data: await fn(req) });
module.exports = {
  create: send((req) => service.create(req.user, req.body)),
  list: async (req, res) =>
    res.json({ success: true, ...(await service.list(req.user, req.query)) }),
  detail: send((req) => service.detail(req.user, req.params.requestId)),
  decide: send((req) =>
    service.decide(req.user, req.params.requestId, req.body),
  ),
  withdraw: send((req) => service.withdraw(req.user, req.params.requestId)),
  settle: send((req) =>
    service.settle(req.user, req.params.requestId, req.body.method),
  ),
  cancel: send((req) =>
    service.cancel(req.user, req.params.requestId, req.body.note),
  ),
  reverseCancelled: send((req) =>
    service.reverseCancelled(req.user, req.params.requestId, req.body.note),
  ),
  checkout: send((req) => gateway.start(req.user, req.params.requestId)),
  reconcile: send((req) => gateway.reconcile(req.user, req.params.attemptId)),
  cancelCheckout: send((req) =>
    gateway.reconcile(req.user, req.params.attemptId, true),
  ),
  students: send((req) => support.searchStudents(req.user, req.query.q)),
  options: send((req) => support.options(req.user, req.params.studentId)),
  assess: send((req) =>
    support.assess(req.user, req.params.studentId, req.body),
  ),
  installment: send((req) =>
    support.installment(req.user, req.params.studentId, req.body),
  ),
  reopen: send((req) =>
    lifecycle.change(req.user, req.params.studentId, "reopen", req.body.note),
  ),
  process: send((req) =>
    lifecycle.change(req.user, req.params.studentId, "process"),
  ),
  issues: send((req) => lifecycle.issues(req.user, req.params.studentId)),
  receipt: async (req, res) => {
    const pdf = await support.receipt(req.user, req.params.requestId);
    res
      .set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="extra-hours-${req.params.requestId}.pdf"`,
      })
      .send(pdf);
  },
};
