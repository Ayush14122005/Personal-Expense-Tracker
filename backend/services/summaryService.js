const summaryModel = require('../models/summaryModel');
const ApiError = require('../utils/ApiError');
const {
  parseCurrency,
  parseDateValue,
  parsePositiveInt,
  parseTransactionType,
} = require('../utils/validators');

function parseMonthRange(monthStr) {
  const trimmed = String(monthStr || '').trim();
  const match = /^(\d{4})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw new ApiError(400, 'month must be in YYYY-MM format.');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new ApiError(400, 'month must have a valid month between 01 and 12.');
  }
  const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);
  return { startDate, endDate };
}

function parseSummaryFilters(query = {}, forcedType = null) {
  const filters = {};
  if (query.month) {
    const range = parseMonthRange(query.month);
    filters.startDate = range.startDate;
    filters.endDate = range.endDate;
  }
  if (query.startDate) {
    const start = parseDateValue(query.startDate, 'startDate', false);
    start.setHours(0, 0, 0, 0);
    filters.startDate = start;
  }
  if (query.endDate) {
    const end = parseDateValue(query.endDate, 'endDate', false);
    end.setHours(23, 59, 59, 999);
    filters.endDate = end;
  }
  if (query.currency) {
    filters.currency = parseCurrency(query.currency);
  }
  if (query.accountId) {
    filters.accountId = parsePositiveInt(query.accountId, 'accountId');
  }
  if (query.categoryId) {
    filters.categoryId = parsePositiveInt(query.categoryId, 'categoryId');
  }
  if (forcedType) {
    filters.type = parseTransactionType(forcedType, true);
  } else if (query.type) {
    filters.type = parseTransactionType(query.type, false);
  }
  return filters;
}

function buildDailyStats(days = []) {
  const byCurrency = new Map();

  for (const row of days) {
    if (!byCurrency.has(row.currency)) {
      byCurrency.set(row.currency, []);
    }
    if (row.totalExpenses > 0) {
      byCurrency.get(row.currency).push({
        dayDate: row.dayDate,
        amount: row.totalExpenses,
      });
    }
  }

  const statsByCurrency = [];
  for (const [currency, expenseDays] of byCurrency.entries()) {
    if (expenseDays.length === 0) {
      statsByCurrency.push({
        currency,
        activeSpendingDays: 0,
        totalExpenses: 0,
        averageDailySpending: 0,
        highestSpendingDay: null,
        lowestSpendingDay: null,
      });
      continue;
    }

    let highest = expenseDays[0];
    let lowest = expenseDays[0];
    let sum = 0;

    for (const d of expenseDays) {
      sum += d.amount;
      if (d.amount > highest.amount) highest = d;
      if (d.amount < lowest.amount) lowest = d;
    }

    statsByCurrency.push({
      currency,
      activeSpendingDays: expenseDays.length,
      totalExpenses: Number(sum.toFixed(2)),
      averageDailySpending: Number((sum / expenseDays.length).toFixed(2)),
      highestSpendingDay: highest,
      lowestSpendingDay: lowest,
    });
  }

  return statsByCurrency;
}

async function getOverallSummary(userId, query = {}, forcedType = null) {
  const filters = parseSummaryFilters(query, forcedType);
  return summaryModel.getOverallSummaryByCurrency(userId, filters);
}

async function getLatestTransaction(userId, query = {}, forcedType = null) {
  const filters = parseSummaryFilters(query, forcedType);
  return summaryModel.getLatestTransaction(userId, filters);
}

async function getMonthlySummary(userId, query = {}, forcedType = null) {
  const filters = parseSummaryFilters(query, forcedType);
  return summaryModel.getMonthlySummary(userId, filters);
}

async function getCategorySummary(userId, query = {}, forcedType = null) {
  const filters = parseSummaryFilters(query, forcedType);
  return summaryModel.getCategorySummary(userId, filters);
}

async function getAccountSummary(userId, query = {}, forcedType = null) {
  const filters = parseSummaryFilters(query, forcedType);
  return summaryModel.getAccountSummary(userId, filters);
}

async function getDailySummary(userId, query = {}) {
  const filters = parseSummaryFilters(query);
  const days = await summaryModel.getDailySummary(userId, filters);
  return {
    days,
    statsByCurrency: buildDailyStats(days),
  };
}

module.exports = {
  parseMonthRange,
  parseSummaryFilters,
  buildDailyStats,
  getOverallSummary,
  getLatestTransaction,
  getMonthlySummary,
  getCategorySummary,
  getAccountSummary,
  getDailySummary,
};
