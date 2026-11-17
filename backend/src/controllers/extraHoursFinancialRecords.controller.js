const service = require("../services/extraHoursFinancialRecords.service");

const list = async (req, res) => {
  res.json({ success: true, ...(await service.list(req.user, req.query)) });
};

module.exports = { list };
