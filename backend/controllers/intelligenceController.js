const asyncHandler = require('../utils/asyncHandler');
const intelligenceService = require('../services/intelligenceService');

const getAnalysis = asyncHandler(async (req, res) => {
  const data = await intelligenceService.getSpendingAnalysis(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

const getRecommendations = asyncHandler(async (req, res) => {
  const data = await intelligenceService.getSmartRecommendations(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

module.exports = {
  getAnalysis,
  getRecommendations,
};
