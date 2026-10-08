const catchAsync = require("../utils/asyncHandler");
const courseOfferingService = require("../services/courseOffering.service");

const createOffering = catchAsync(async (req, res) => {
  const offering = await courseOfferingService.createOffering(req.body, req.user.id);
  res.status(201).json({ success: true, data: offering });
});

const getOfferings = catchAsync(async (req, res) => {
  const result = await courseOfferingService.getOfferings(req.query);
  res.json({
    success: true,
    data: result.results,
    meta: {
      page: result.page,
      limit: result.limit,
      total: result.totalResults
    }
  });
});

const getOfferingById = catchAsync(async (req, res) => {
  const offering = await courseOfferingService.getOfferingById(req.params.id);
  res.json({ success: true, data: offering });
});

const updateOffering = catchAsync(async (req, res) => {
  const offering = await courseOfferingService.updateOffering(req.params.id, req.body, req.user.id);
  res.json({ success: true, data: offering });
});

const deleteOffering = catchAsync(async (req, res) => {
  const deleted = await courseOfferingService.deleteOffering(req.params.id);
  res.json({ success: true, data: deleted });
});

const publishOffering = catchAsync(async (req, res) => {
  const offering = await courseOfferingService.publishOffering(req.params.id, req.body.publicationStatus, req.user.id);
  res.json({ success: true, data: offering });
});

const createSlot = catchAsync(async (req, res) => {
  const slot = await courseOfferingService.createSlot(req.params.id, req.body);
  res.status(201).json({ success: true, data: slot });
});

const updateSlot = catchAsync(async (req, res) => {
  const slot = await courseOfferingService.updateSlot(req.params.id, req.params.slotId, req.body);
  res.json({ success: true, data: slot });
});

const deleteSlot = catchAsync(async (req, res) => {
  const deleted = await courseOfferingService.deleteSlot(req.params.id, req.params.slotId);
  res.json({ success: true, data: deleted });
});

module.exports = {
  createOffering,
  getOfferings,
  getOfferingById,
  updateOffering,
  deleteOffering,
  publishOffering,
  createSlot,
  updateSlot,
  deleteSlot,
};
