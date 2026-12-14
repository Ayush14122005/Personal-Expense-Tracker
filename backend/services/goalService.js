const goalModel = require('../models/goalModel');
const alertService = require('./alertService');
const ApiError = require('../utils/ApiError');
const {
  parsePositiveInt,
  parsePositiveAmount,
  parseNonEmptyString,
  parseOptionalString,
  parseDateValue,
  parseCurrency,
} = require('../utils/validators');

async function listGoals(userId) {
  return goalModel.findAllByUser(userId);
}

async function getGoalById(userId, idParam) {
  const goalId = parsePositiveInt(idParam, 'goalId');
  const goal = await goalModel.findByIdAndUser(goalId, userId);
  if (!goal) throw new ApiError(404, 'Financial goal not found.');
  return goal;
}

async function createGoal(userId, body) {
  const goalName = parseNonEmptyString(body.goalName, 'goalName', 150);
  const targetAmount = parsePositiveAmount(body.targetAmount, 'targetAmount');
  const targetDate = parseDateValue(body.targetDate, 'targetDate', false);
  const currency = parseCurrency(body.currency, 'INR');
  const goalDescription = parseOptionalString(body.goalDescription, 500);

  return goalModel.create({
    userId,
    goalName,
    targetAmount,
    targetDate,
    currency,
    goalDescription,
  });
}

async function updateGoal(userId, idParam, body) {
  const goalId = parsePositiveInt(idParam, 'goalId');
  const existing = await goalModel.findByIdAndUser(goalId, userId);
  if (!existing) throw new ApiError(404, 'Financial goal not found.');

  const goalName = parseNonEmptyString(
    body.goalName !== undefined ? body.goalName : existing.goalName,
    'goalName',
    150
  );
  const targetAmount =
    body.targetAmount !== undefined
      ? parsePositiveAmount(body.targetAmount, 'targetAmount')
      : existing.targetAmount;
  const targetDate =
    body.targetDate !== undefined
      ? parseDateValue(body.targetDate, 'targetDate', false)
      : existing.targetDate;
  const currency = parseCurrency(
    body.currency !== undefined ? body.currency : existing.currency,
    existing.currency
  );
  const goalDescription =
    body.goalDescription !== undefined
      ? parseOptionalString(body.goalDescription, 500)
      : existing.goalDescription || null;

  let goalStatus = body.goalStatus
    ? String(body.goalStatus).trim().toUpperCase()
    : existing.goalStatus;
  if (!['ACTIVE', 'COMPLETED', 'PAUSED'].includes(goalStatus)) {
    throw new ApiError(400, "goalStatus must be 'ACTIVE', 'COMPLETED', or 'PAUSED'.");
  }
  if (existing.currentSavedAmount >= targetAmount && goalStatus === 'ACTIVE') {
    goalStatus = 'COMPLETED';
  }

  return goalModel.updateOwned(goalId, userId, {
    goalName,
    targetAmount,
    targetDate,
    currency,
    goalDescription,
    goalStatus,
  });
}

async function deleteGoal(userId, idParam) {
  const goalId = parsePositiveInt(idParam, 'goalId');
  const deleted = await goalModel.removeOwned(goalId, userId);
  if (!deleted) throw new ApiError(404, 'Financial goal not found.');
  return { deleted: true, goalId };
}

async function getContributions(userId, idParam) {
  const goalId = parsePositiveInt(idParam, 'goalId');
  const goal = await goalModel.findByIdAndUser(goalId, userId);
  if (!goal) throw new ApiError(404, 'Financial goal not found.');
  return goalModel.listContributions(goalId, userId);
}

async function addContribution(userId, idParam, body) {
  const goalId = parsePositiveInt(idParam, 'goalId');
  const goal = await goalModel.findByIdAndUser(goalId, userId);
  if (!goal) throw new ApiError(404, 'Financial goal not found.');

  const amount = parsePositiveAmount(body.amount, 'amount');
  const contributionDate =
    parseDateValue(body.contributionDate, 'contributionDate', false) || new Date();
  const notes = parseOptionalString(body.notes, 255);

  const outcome = await goalModel.addContributionAtomic({
    goalId,
    userId,
    amount,
    contributionDate,
    notes,
  });

  const updatedGoal = await goalModel.findByIdAndUser(goalId, userId);

  try {
    if (updatedGoal.progressPct >= 100) {
      await alertService.createGoalAlert(
        userId,
        updatedGoal.goalName,
        `Congratulations! You reached 100% of your ${updatedGoal.targetAmount} ${updatedGoal.currency} goal.`,
        updatedGoal.currentSavedAmount,
        updatedGoal.targetAmount,
        updatedGoal.currency,
        `GOAL:${goalId}:100`
      );
    } else if (updatedGoal.progressPct >= 50) {
      await alertService.createGoalAlert(
        userId,
        updatedGoal.goalName,
        `You have reached ${updatedGoal.progressPct}% of your ${updatedGoal.goalName} goal.`,
        updatedGoal.currentSavedAmount,
        updatedGoal.targetAmount,
        updatedGoal.currency,
        `GOAL:${goalId}:50`
      );
    }
  } catch (_err) {
    // Do not fail contribution if alert insert is skipped
  }

  return {
    contributionId: outcome.contributionId,
    goal: updatedGoal,
  };
}

async function editContribution(userId, idParam, contribIdParam, body) {
  const goalId = parsePositiveInt(idParam, 'goalId');
  const contributionId = parsePositiveInt(contribIdParam, 'contributionId');
  const goal = await goalModel.findByIdAndUser(goalId, userId);
  if (!goal) throw new ApiError(404, 'Financial goal not found.');

  const amount = parsePositiveAmount(body.amount, 'amount');
  const contributionDate =
    parseDateValue(body.contributionDate, 'contributionDate', false) || new Date();
  const notes = parseOptionalString(body.notes, 255);

  const outcome = await goalModel.updateContributionAtomic({
    contributionId,
    goalId,
    userId,
    amount,
    contributionDate,
    notes,
  });
  if (!outcome) throw new ApiError(404, 'Contribution not found.');

  const updatedGoal = await goalModel.findByIdAndUser(goalId, userId);
  return { contributionId, goal: updatedGoal };
}

module.exports = {
  listGoals,
  getGoalById,
  createGoal,
  updateGoal,
  deleteGoal,
  getContributions,
  addContribution,
  editContribution,
};
