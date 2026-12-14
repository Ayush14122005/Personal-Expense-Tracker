const savingsModel = require('../models/savingsModel');
const summaryModel = require('../models/summaryModel');
const ApiError = require('../utils/ApiError');
const {
  parsePositiveInt,
  parsePositiveAmount,
  parseOptionalString,
  parseCurrency,
} = require('../utils/validators');

function calculateSavingsProgress(actualSavings, targetAmount) {
  if (!targetAmount || targetAmount <= 0) {
    return {
      targetAmount: 0,
      actualSavings,
      targetRemaining: 0,
      achievementPct: 0,
      hasTarget: false,
    };
  }
  const targetRemaining = Number((targetAmount - actualSavings).toFixed(2));
  const achievementPct = Number(((actualSavings / targetAmount) * 100).toFixed(2));
  return {
    targetAmount,
    actualSavings,
    targetRemaining,
    achievementPct,
    hasTarget: true,
  };
}

async function getSavingsSummary(userId, query = {}) {
  const now = new Date();
  const month = query.month ? parsePositiveInt(query.month, 'month') : now.getMonth() + 1;
  const year = query.year ? parsePositiveInt(query.year, 'year') : now.getFullYear();
  const currency = parseCurrency(query.currency, 'INR');

  if (month < 1 || month > 12) throw new ApiError(400, 'month must be between 1 and 12.');

  const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  const [overallRows, target] = await Promise.all([
    summaryModel.getOverallSummaryByCurrency(userId, { startDate, endDate, currency }),
    savingsModel.findTargetForPeriod(userId, month, year, currency),
  ]);

  const monthStat = overallRows[0] || {
    totalIncome: 0,
    totalExpenses: 0,
    netSavings: 0,
    savingsRate: 0,
  };

  const progress = calculateSavingsProgress(monthStat.netSavings, target?.targetAmount || 0);

  return {
    month,
    year,
    currency,
    totalIncome: monthStat.totalIncome,
    totalExpenses: monthStat.totalExpenses,
    monthlySavings: monthStat.netSavings,
    savingsRate: monthStat.savingsRate,
    target,
    ...progress,
  };
}

async function getSavingsHistory(userId, query = {}) {
  const currency = parseCurrency(query.currency, 'INR');
  const [monthlyRows, targets] = await Promise.all([
    summaryModel.getMonthlySummary(userId, { currency }),
    savingsModel.findAllTargetsByUser(userId, currency),
  ]);

  const targetMap = new Map();
  targets.forEach((t) => {
    const key = `${t.targetYear}-${String(t.targetMonth).padStart(2, '0')}`;
    targetMap.set(key, t.targetAmount);
  });

  const history = monthlyRows.map((m) => {
    const targetAmount = targetMap.get(m.yearMonth) || 0;
    const progress = calculateSavingsProgress(m.netSavings, targetAmount);
    return {
      yearMonth: m.yearMonth,
      currency: m.currency,
      totalIncome: m.totalIncome,
      totalExpenses: m.totalExpenses,
      actualSavings: m.netSavings,
      ...progress,
    };
  });

  return history;
}

async function upsertSavingsTarget(userId, body) {
  const now = new Date();
  const targetMonth = body.targetMonth
    ? parsePositiveInt(body.targetMonth, 'targetMonth')
    : now.getMonth() + 1;
  const targetYear = body.targetYear
    ? parsePositiveInt(body.targetYear, 'targetYear')
    : now.getFullYear();
  if (targetMonth < 1 || targetMonth > 12) {
    throw new ApiError(400, 'targetMonth must be between 1 and 12.');
  }
  if (targetYear < 2000 || targetYear > 2100) {
    throw new ApiError(400, 'targetYear must be between 2000 and 2100.');
  }

  const targetAmount = parsePositiveAmount(body.targetAmount, 'targetAmount');
  const currency = parseCurrency(body.currency, 'INR');
  const notes = parseOptionalString(body.notes, 255);

  return savingsModel.upsertTarget({
    userId,
    targetMonth,
    targetYear,
    targetAmount,
    currency,
    notes,
  });
}

module.exports = {
  calculateSavingsProgress,
  getSavingsSummary,
  getSavingsHistory,
  upsertSavingsTarget,
};
