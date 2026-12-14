const budgetModel = require('../models/budgetModel');
const categoryModel = require('../models/categoryModel');
const summaryModel = require('../models/summaryModel');
const alertService = require('./alertService');
const ApiError = require('../utils/ApiError');
const {
  parsePositiveInt,
  parsePositiveAmount,
  parseOptionalString,
  parseCurrency,
} = require('../utils/validators');

function parseMonthYear(month, year) {
  const m = parsePositiveInt(month, 'budgetMonth');
  const y = parsePositiveInt(year, 'budgetYear');
  if (m < 1 || m > 12) throw new ApiError(400, 'budgetMonth must be between 1 and 12.');
  if (y < 2000 || y > 2100) throw new ApiError(400, 'budgetYear must be between 2000 and 2100.');
  return { budgetMonth: m, budgetYear: y };
}

function parseThresholds(warnVal, critVal) {
  const warningThreshold = warnVal !== undefined && warnVal !== '' ? Number(warnVal) : 70;
  const criticalThreshold = critVal !== undefined && critVal !== '' ? Number(critVal) : 90;
  if (!Number.isFinite(warningThreshold) || warningThreshold <= 0 || warningThreshold >= 100) {
    throw new ApiError(400, 'warningThreshold must be between 1 and 99.');
  }
  if (
    !Number.isFinite(criticalThreshold) ||
    criticalThreshold <= warningThreshold ||
    criticalThreshold > 100
  ) {
    throw new ApiError(400, 'criticalThreshold must be greater than warningThreshold and <= 100.');
  }
  return { warningThreshold, criticalThreshold };
}

function summarizeBudgets(budgets = [], periodTotalExpenses = 0) {
  const overallBudgets = budgets.filter((b) => b.budgetType === 'OVERALL');
  const categoryBudgets = budgets.filter((b) => b.budgetType === 'CATEGORY');

  const categoryAllocatedSum = Number(
    categoryBudgets.reduce((sum, b) => sum + b.budgetAmount, 0).toFixed(2)
  );
  const categoryActualSum = Number(
    categoryBudgets.reduce((sum, b) => sum + b.actualExpenses, 0).toFixed(2)
  );

  // Never double-count category expenses into overall budget!
  const overallBudget = overallBudgets[0] || null;
  const totalMonthlyBudget = overallBudget
    ? overallBudget.budgetAmount
    : categoryAllocatedSum;
  const totalActualExpenses = overallBudget
    ? overallBudget.actualExpenses
    : periodTotalExpenses > 0
    ? periodTotalExpenses
    : categoryActualSum;

  const remainingBudget = Number((totalMonthlyBudget - totalActualExpenses).toFixed(2));
  const overallUtilisationPct =
    totalMonthlyBudget > 0
      ? Number(((totalActualExpenses / totalMonthlyBudget) * 100).toFixed(2))
      : 0;

  const exceededCount = budgets.filter((b) => b.status === 'EXCEEDED').length;
  const warningOrCriticalCount = budgets.filter(
    (b) => b.status === 'WARNING' || b.status === 'CRITICAL'
  ).length;

  return {
    totalMonthlyBudget,
    totalActualExpenses,
    remainingBudget,
    overallUtilisationPct,
    budgetCount: budgets.length,
    overallBudgetCount: overallBudgets.length,
    categoryBudgetCount: categoryBudgets.length,
    categoryAllocatedSum,
    categoryActualSum,
    exceededCount,
    warningOrCriticalCount,
    overallBudget,
    categoryBudgets,
  };
}

async function listBudgets(userId, query = {}) {
  const filters = {};
  if (query.month) filters.month = parsePositiveInt(query.month, 'month');
  if (query.year) filters.year = parsePositiveInt(query.year, 'year');
  if (query.categoryId) filters.categoryId = parsePositiveInt(query.categoryId, 'categoryId');
  if (query.budgetType) {
    const bt = String(query.budgetType).trim().toUpperCase();
    if (bt !== 'OVERALL' && bt !== 'CATEGORY') {
      throw new ApiError(400, "budgetType must be 'OVERALL' or 'CATEGORY'.");
    }
    filters.budgetType = bt;
  }
  if (query.currency) filters.currency = parseCurrency(query.currency);
  if (query.search) filters.search = String(query.search).trim();

  return budgetModel.findAllByUser(userId, filters);
}

async function getBudgetById(userId, idParam) {
  const budgetId = parsePositiveInt(idParam, 'budgetId');
  const budget = await budgetModel.findByIdAndUser(budgetId, userId);
  if (!budget) throw new ApiError(404, 'Budget not found.');
  return budget;
}

async function validateAndBuildBudget(userId, body, excludeBudgetId = null) {
  const budgetType = String(body.budgetType || (body.categoryId ? 'CATEGORY' : 'OVERALL'))
    .trim()
    .toUpperCase();
  if (budgetType !== 'OVERALL' && budgetType !== 'CATEGORY') {
    throw new ApiError(400, "budgetType must be 'OVERALL' or 'CATEGORY'.");
  }

  let categoryId = null;
  if (budgetType === 'CATEGORY') {
    categoryId = parsePositiveInt(body.categoryId, 'categoryId');
    const category = await categoryModel.findAccessibleById(categoryId, userId);
    if (!category) throw new ApiError(404, 'Selected category was not found.');
    if (category.categoryType !== 'EXPENSE') {
      throw new ApiError(400, 'Budgets can only be assigned to EXPENSE categories.');
    }
  }

  const { budgetMonth, budgetYear } = parseMonthYear(body.budgetMonth, body.budgetYear);
  const budgetAmount = parsePositiveAmount(body.budgetAmount, 'budgetAmount');
  const currency = parseCurrency(body.currency, 'INR');
  const budgetName = parseOptionalString(body.budgetName, 150);
  const { warningThreshold, criticalThreshold } = parseThresholds(
    body.warningThreshold,
    body.criticalThreshold
  );

  const dup = await budgetModel.findDuplicateBudget(
    userId,
    { categoryId, budgetType, budgetMonth, budgetYear, currency },
    excludeBudgetId
  );
  if (dup) {
    throw new ApiError(
      409,
      `A ${budgetType.toLowerCase()} budget already exists for this period (${budgetMonth}/${budgetYear}) and currency (${currency}).`
    );
  }

  return {
    userId,
    categoryId,
    budgetName,
    budgetType,
    budgetMonth,
    budgetYear,
    budgetAmount,
    currency,
    warningThreshold,
    criticalThreshold,
  };
}

async function createBudget(userId, body) {
  const payload = await validateAndBuildBudget(userId, body);
  const created = await budgetModel.create(payload);
  await alertService.evaluateBudgetsForPeriod(
    userId,
    created.budgetMonth,
    created.budgetYear,
    created.currency
  );
  return created;
}

async function updateBudget(userId, idParam, body) {
  const budgetId = parsePositiveInt(idParam, 'budgetId');
  const existing = await budgetModel.findByIdAndUser(budgetId, userId);
  if (!existing) throw new ApiError(404, 'Budget not found.');

  const merged = {
    budgetType: body.budgetType !== undefined ? body.budgetType : existing.budgetType,
    categoryId:
      body.categoryId !== undefined
        ? body.categoryId
        : (body.budgetType || existing.budgetType) === 'OVERALL'
        ? null
        : existing.categoryId,
    budgetName: body.budgetName !== undefined ? body.budgetName : existing.budgetName,
    budgetMonth: body.budgetMonth !== undefined ? body.budgetMonth : existing.budgetMonth,
    budgetYear: body.budgetYear !== undefined ? body.budgetYear : existing.budgetYear,
    budgetAmount: body.budgetAmount !== undefined ? body.budgetAmount : existing.budgetAmount,
    currency: body.currency !== undefined ? body.currency : existing.currency,
    warningThreshold:
      body.warningThreshold !== undefined ? body.warningThreshold : existing.warningThreshold,
    criticalThreshold:
      body.criticalThreshold !== undefined ? body.criticalThreshold : existing.criticalThreshold,
  };

  const payload = await validateAndBuildBudget(userId, merged, budgetId);
  const updated = await budgetModel.updateOwned(budgetId, userId, payload);
  await alertService.evaluateBudgetsForPeriod(
    userId,
    updated.budgetMonth,
    updated.budgetYear,
    updated.currency
  );
  return updated;
}

async function deleteBudget(userId, idParam) {
  const budgetId = parsePositiveInt(idParam, 'budgetId');
  const deleted = await budgetModel.removeOwned(budgetId, userId);
  if (!deleted) throw new ApiError(404, 'Budget not found.');
  return { deleted: true, budgetId };
}

async function getBudgetSummary(userId, query = {}) {
  const now = new Date();
  const month = query.month ? parsePositiveInt(query.month, 'month') : now.getMonth() + 1;
  const year = query.year ? parsePositiveInt(query.year, 'year') : now.getFullYear();
  const currency = parseCurrency(query.currency, 'INR');

  const [budgets, periodTotalExpenses] = await Promise.all([
    budgetModel.findAllByUser(userId, { month, year, currency }),
    budgetModel.getTotalPeriodExpenses(userId, month, year, currency),
  ]);

  return {
    month,
    year,
    currency,
    ...summarizeBudgets(budgets, periodTotalExpenses),
    budgets,
  };
}

async function getBudgetPerformance(userId, query = {}) {
  const now = new Date();
  const month = query.month ? parsePositiveInt(query.month, 'month') : now.getMonth() + 1;
  const year = query.year ? parsePositiveInt(query.year, 'year') : now.getFullYear();
  const currency = parseCurrency(query.currency, 'INR');

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;

  const [currentBudgets, prevBudgets, allBudgets, monthlyTotals] = await Promise.all([
    budgetModel.findAllByUser(userId, { month, year, currency }),
    budgetModel.findAllByUser(userId, { month: prevMonth, year: prevYear, currency }),
    budgetModel.findAllByUser(userId, { currency }),
    summaryModel.getMonthlySummary(userId, { currency }),
  ]);

  const currentCatMap = new Map();
  currentBudgets
    .filter((b) => b.budgetType === 'CATEGORY')
    .forEach((b) => currentCatMap.set(b.categoryId, b));

  const prevCatMap = new Map();
  prevBudgets
    .filter((b) => b.budgetType === 'CATEGORY')
    .forEach((b) => prevCatMap.set(b.categoryId, b));

  const categoryComparison = Array.from(currentCatMap.values()).map((curr) => {
    const prev = prevCatMap.get(curr.categoryId);
    const prevActual = prev ? prev.actualExpenses : null;
    const diffAmount =
      prevActual !== null ? Number((curr.actualExpenses - prevActual).toFixed(2)) : null;
    const diffPct =
      prevActual !== null && prevActual > 0
        ? Number((((curr.actualExpenses - prevActual) / prevActual) * 100).toFixed(1))
        : null;

    return {
      categoryId: curr.categoryId,
      categoryName: curr.categoryName,
      budgetAmount: curr.budgetAmount,
      actualExpenses: curr.actualExpenses,
      remainingBudget: curr.remainingBudget,
      utilisationPct: curr.utilisationPct,
      status: curr.status,
      previousActualExpenses: prevActual,
      spendingDiffAmount: diffAmount,
      spendingDiffPct: diffPct,
    };
  });

  const overspent = categoryComparison
    .filter((c) => c.actualExpenses > c.budgetAmount)
    .sort((a, b) => b.actualExpenses - b.budgetAmount - (a.actualExpenses - a.budgetAmount));

  const withinBudget = categoryComparison
    .filter((c) => c.actualExpenses <= c.budgetAmount)
    .sort((a, b) => a.utilisationPct - b.utilisationPct);

  const improvedCategories = categoryComparison.filter(
    (c) => c.spendingDiffAmount !== null && c.spendingDiffAmount < 0
  );

  // Build historical month-by-month budget vs actual trend
  const monthlyByKey = new Map();
  for (const b of allBudgets) {
    const key = `${b.budgetYear}-${String(b.budgetMonth).padStart(2, '0')}`;
    if (!monthlyByKey.has(key)) {
      monthlyByKey.set(key, { yearMonth: key, overallBudget: null, categoryBudgetSum: 0 });
    }
    const entry = monthlyByKey.get(key);
    if (b.budgetType === 'OVERALL') entry.overallBudget = b.budgetAmount;
    else entry.categoryBudgetSum += b.budgetAmount;
  }

  const monthlyExpensesMap = new Map();
  monthlyTotals.forEach((m) => monthlyExpensesMap.set(m.yearMonth, m));

  const historicalTrend = Array.from(monthlyByKey.values())
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth))
    .map((item) => {
      const mStat = monthlyExpensesMap.get(item.yearMonth);
      const plannedBudget = Number(
        (item.overallBudget !== null ? item.overallBudget : item.categoryBudgetSum).toFixed(2)
      );
      const actualExpenses = Number((mStat?.totalExpenses || 0).toFixed(2));
      const utilisationPct =
        plannedBudget > 0 ? Number(((actualExpenses / plannedBudget) * 100).toFixed(2)) : 0;
      return {
        yearMonth: item.yearMonth,
        plannedBudget,
        actualExpenses,
        netSavings: Number((mStat?.netSavings || 0).toFixed(2)),
        utilisationPct,
      };
    });

  return {
    month,
    year,
    prevMonth,
    prevYear,
    currency,
    categoryComparison,
    highestOverspendingCategory: overspent[0] || null,
    bestPerformingCategory: withinBudget[0] || null,
    improvedCategories,
    historicalTrend,
  };
}

module.exports = {
  parseMonthYear,
  parseThresholds,
  summarizeBudgets,
  listBudgets,
  getBudgetById,
  createBudget,
  updateBudget,
  deleteBudget,
  getBudgetSummary,
  getBudgetPerformance,
};
