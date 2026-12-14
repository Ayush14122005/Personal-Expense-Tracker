const asyncHandler = require('../utils/asyncHandler');
const savingsService = require('../services/savingsService');

const getSummary = asyncHandler(async (req, res) => {
  const data = await savingsService.getSavingsSummary(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

const getHistory = asyncHandler(async (req, res) => {
  const data = await savingsService.getSavingsHistory(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

const upsertTarget = asyncHandler(async (req, res) => {
  const data = await savingsService.upsertSavingsTarget(req.user.userId, req.body);
  res.status(200).json({ success: true, message: 'Monthly savings target saved.', data });
});

module.exports = {
  getSummary,
  getHistory,
  upsertTarget,
};
