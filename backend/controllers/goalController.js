const asyncHandler = require('../utils/asyncHandler');
const goalService = require('../services/goalService');

const listGoals = asyncHandler(async (req, res) => {
  const data = await goalService.listGoals(req.user.userId);
  res.status(200).json({ success: true, data });
});

const getGoal = asyncHandler(async (req, res) => {
  const data = await goalService.getGoalById(req.user.userId, req.params.id);
  res.status(200).json({ success: true, data });
});

const createGoal = asyncHandler(async (req, res) => {
  const data = await goalService.createGoal(req.user.userId, req.body);
  res.status(201).json({ success: true, message: 'Financial goal created.', data });
});

const updateGoal = asyncHandler(async (req, res) => {
  const data = await goalService.updateGoal(req.user.userId, req.params.id, req.body);
  res.status(200).json({ success: true, message: 'Financial goal updated.', data });
});

const deleteGoal = asyncHandler(async (req, res) => {
  const data = await goalService.deleteGoal(req.user.userId, req.params.id);
  res.status(200).json({ success: true, message: 'Financial goal deleted.', data });
});

const listContributions = asyncHandler(async (req, res) => {
  const data = await goalService.getContributions(req.user.userId, req.params.id);
  res.status(200).json({ success: true, data });
});

const addContribution = asyncHandler(async (req, res) => {
  const data = await goalService.addContribution(req.user.userId, req.params.id, req.body);
  res.status(201).json({ success: true, message: 'Contribution recorded.', data });
});

const updateContribution = asyncHandler(async (req, res) => {
  const data = await goalService.editContribution(
    req.user.userId,
    req.params.id,
    req.params.contributionId,
    req.body
  );
  res.status(200).json({ success: true, message: 'Contribution updated.', data });
});

module.exports = {
  listGoals,
  getGoal,
  createGoal,
  updateGoal,
  deleteGoal,
  listContributions,
  addContribution,
  updateContribution,
};
