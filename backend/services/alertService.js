const alertModel = require('../models/alertModel');
const budgetModel = require('../models/budgetModel');
const ApiError = require('../utils/ApiError');
const { parsePositiveInt } = require('../utils/validators');

function determineCrossedThresholds(budget) {
  const pct = Number(budget.utilisationPct || 0);
  const warn = Number(budget.warningThreshold || 70);
  const crit = Number(budget.criticalThreshold || 90);
  const periodKey = `${budget.budgetYear}-${String(budget.budgetMonth).padStart(2, '0')}`;
  const isOverall = budget.budgetType === 'OVERALL';

  const crossed = [];
  const stale = [];

  const key70 = `BUDGET:${budget.budgetId}:${periodKey}:WARN`;
  const key90 = `BUDGET:${budget.budgetId}:${periodKey}:CRIT`;
  const key100 = `BUDGET:${budget.budgetId}:${periodKey}:EXCEEDED`;

  if (pct >= warn) {
    crossed.push({
      thresholdKey: key70,
      alertType: isOverall ? 'Overall Budget Warning' : 'Budget Warning',
      severity: 'WARNING',
      alertTitle: `${budget.budgetName} reached ${pct}%`,
      description: `Spending (${budget.actualExpenses} ${budget.currency}) reached ${pct}% of your ${budget.budgetAmount} ${budget.currency} budget.`,
    });
  } else {
    stale.push(key70);
  }

  if (pct >= crit) {
    crossed.push({
      thresholdKey: key90,
      alertType: 'Budget Critical',
      severity: 'CRITICAL',
      alertTitle: `${budget.budgetName} is at critical level (${pct}%)`,
      description: `Spending (${budget.actualExpenses} ${budget.currency}) crossed the ${crit}% critical threshold of ${budget.budgetAmount} ${budget.currency}.`,
    });
  } else {
    stale.push(key90);
  }

  if (pct >= 100) {
    crossed.push({
      thresholdKey: key100,
      alertType: 'Budget Exceeded',
      severity: 'EXCEEDED',
      alertTitle: `${budget.budgetName} exceeded!`,
      description: `Spending (${budget.actualExpenses} ${budget.currency}) exceeded the ${budget.budgetAmount} ${budget.currency} limit by ${budget.exceededAmount} ${budget.currency}.`,
    });
  } else {
    stale.push(key100);
  }

  return { crossed, stale };
}

async function evaluateBudgetsForPeriod(userId, month, year, currency = null) {
  const filters = { month, year };
  if (currency) filters.currency = currency;

  const budgets = await budgetModel.findAllByUser(userId, filters);
  const generated = [];

  for (const budget of budgets) {
    const { crossed, stale } = determineCrossedThresholds(budget);
    if (stale.length > 0) {
      await alertModel.deleteByThresholdKeys(userId, stale);
    }
    for (const item of crossed) {
      const res = await alertModel.upsertAlert({
        userId,
        budgetId: budget.budgetId,
        categoryId: budget.categoryId,
        alertType: item.alertType,
        severity: item.severity,
        alertTitle: item.alertTitle,
        description: item.description,
        currentSpending: budget.actualExpenses,
        budgetAmount: budget.budgetAmount,
        currency: budget.currency,
        thresholdKey: item.thresholdKey,
      });
      if (res.created) generated.push(res.alertId);
    }
  }

  return generated;
}

async function listAlerts(userId, query = {}) {
  const unreadOnly = String(query.unreadOnly || '').toLowerCase() === 'true';
  const limit = query.limit ? Math.min(parsePositiveInt(query.limit, 'limit'), 100) : 50;
  const [alerts, unreadCount] = await Promise.all([
    alertModel.findByUser(userId, { unreadOnly, limit }),
    alertModel.countUnread(userId),
  ]);
  return { alerts, unreadCount };
}

async function getAlertHistory(userId, query = {}) {
  const limit = query.limit ? Math.min(parsePositiveInt(query.limit, 'limit'), 200) : 100;
  const alerts = await alertModel.findByUser(userId, { unreadOnly: false, limit });
  return alerts;
}

async function markAlertRead(userId, idParam) {
  const alertId = parsePositiveInt(idParam, 'alertId');
  const updated = await alertModel.markAsRead(alertId, userId);
  if (!updated) throw new ApiError(404, 'Alert not found.');
  return { alertId, isRead: true };
}

async function markAllAlertsRead(userId) {
  const count = await alertModel.markAllAsRead(userId);
  return { markedRead: count };
}

async function createGoalAlert(userId, goalName, milestoneMsg, currentSaved, targetAmount, currency, key) {
  return alertModel.upsertAlert({
    userId,
    budgetId: null,
    categoryId: null,
    alertType: 'Savings Goal Update',
    severity: 'INFO',
    alertTitle: `Goal Update: ${goalName}`,
    description: milestoneMsg,
    currentSpending: currentSaved,
    budgetAmount: targetAmount,
    currency,
    thresholdKey: key,
  });
}

module.exports = {
  determineCrossedThresholds,
  evaluateBudgetsForPeriod,
  listAlerts,
  getAlertHistory,
  markAlertRead,
  markAllAlertsRead,
  createGoalAlert,
};
