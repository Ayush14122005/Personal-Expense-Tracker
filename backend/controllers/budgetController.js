const asyncHandler = require('../utils/asyncHandler');
const budgetService = require('../services/budgetService');

const listBudgets = asyncHandler(async (req, res) => {
  const data = await budgetService.listBudgets(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

const getBudget = asyncHandler(async (req, res) => {
  const data = await budgetService.getBudgetById(req.user.userId, req.params.id);
  res.status(200).json({ success: true, data });
});

const createBudget = asyncHandler(async (req, res) => {
  const data = await budgetService.createBudget(req.user.userId, req.body);
  res.status(201).json({ success: true, message: 'Budget created successfully.', data });
});

const updateBudget = asyncHandler(async (req, res) => {
  const data = await budgetService.updateBudget(req.user.userId, req.params.id, req.body);
  res.status(200).json({ success: true, message: 'Budget updated successfully.', data });
});

const deleteBudget = asyncHandler(async (req, res) => {
  const data = await budgetService.deleteBudget(req.user.userId, req.params.id);
  res.status(200).json({ success: true, message: 'Budget deleted successfully.', data });
});

const getBudgetSummary = asyncHandler(async (req, res) => {
  const data = await budgetService.getBudgetSummary(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

const getBudgetPerformance = asyncHandler(async (req, res) => {
  const data = await budgetService.getBudgetPerformance(req.user.userId, req.query);
  res.status(200).json({ success: true, data });
});

module.exports = {
  listBudgets,
  getBudget,
  createBudget,
  updateBudget,
  deleteBudget,
  getBudgetSummary,
  getBudgetPerformance,
};
