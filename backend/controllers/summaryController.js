const asyncHandler = require('../utils/asyncHandler');
const summaryService = require('../services/summaryService');

const getOverallSummary = asyncHandler(async (req, res) => {
  const data = await summaryService.getOverallSummary(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

const getMonthlySummary = asyncHandler(async (req, res) => {
  const data = await summaryService.getMonthlySummary(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

const getCategorySummary = asyncHandler(async (req, res) => {
  const data = await summaryService.getCategorySummary(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

const getAccountSummary = asyncHandler(async (req, res) => {
  const data = await summaryService.getAccountSummary(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

const getDailySummary = asyncHandler(async (req, res) => {
  const data = await summaryService.getDailySummary(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

const getIncomeSummary = asyncHandler(async (req, res) => {
  const [overall, monthly, byCategory, latestTransaction] = await Promise.all([
    summaryService.getOverallSummary(req.user.userId, req.query, 'INCOME'),
    summaryService.getMonthlySummary(req.user.userId, req.query, 'INCOME'),
    summaryService.getCategorySummary(req.user.userId, req.query, 'INCOME'),
    summaryService.getLatestTransaction(req.user.userId, req.query, 'INCOME'),
  ]);
  res.status(200).json({
    success: true,
    data: { overall, monthly, byCategory, latestTransaction },
  });
});

const getExpenseSummary = asyncHandler(async (req, res) => {
  const [overall, monthly, byCategory, latestTransaction] = await Promise.all([
    summaryService.getOverallSummary(req.user.userId, req.query, 'EXPENSE'),
    summaryService.getMonthlySummary(req.user.userId, req.query, 'EXPENSE'),
    summaryService.getCategorySummary(req.user.userId, req.query, 'EXPENSE'),
    summaryService.getLatestTransaction(req.user.userId, req.query, 'EXPENSE'),
  ]);
  res.status(200).json({
    success: true,
    data: { overall, monthly, byCategory, latestTransaction },
  });
});

module.exports = {
  getOverallSummary,
  getMonthlySummary,
  getCategorySummary,
  getAccountSummary,
  getDailySummary,
  getIncomeSummary,
  getExpenseSummary,
};
