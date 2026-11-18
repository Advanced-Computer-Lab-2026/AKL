const service = require("../services/slotChange.service");

const send = (fn) => async (req, res) => res.json({ success: true, data: await fn(req) });

module.exports = {
  list: async (req, res) => res.json({ success: true, ...(await service.list(req.user, req.query)) }),
  detail: send((req) => service.detail(req.user, req.params.requestId)),
  decide: send((req) => service.decide(req.user, req.params.requestId, req.body)),
};
