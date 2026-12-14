process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_unit_tests_only_12345';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../app');
const ApiError = require('../utils/ApiError');
const budgetModel = require('../models/budgetModel');
const budgetService = require('../services/budgetService');
const categoryModel = require('../models/categoryModel');
const alertService = require('../services/alertService');
const alertModel = require('../models/alertModel');
const intelligenceService = require('../services/intelligenceService');
const goalModel = require('../models/goalModel');
const goalService = require('../services/goalService');
const savingsService = require('../services/savingsService');
const recurringService = require('../services/recurringService');
const recurringModel = require('../models/recurringModel');

function requestApp(server, method, path) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const req = http.request(
      { hostname: '127.0.0.1', port: addr.port, path, method },
      (res) => {
        let raw = '';
        res.on('data', (c) => {
          raw += c;
        });
        res.on('end', () => resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : null }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test('Budget metrics compute Safe, Warning, Critical, and Exceeded statuses accurately', () => {
  const safe = budgetModel.computeBudgetMetrics({
    BUDGET_ID: 1,
    USER_ID: 1,
    CATEGORY_ID: 5,
    CATEGORY_NAME: 'Food',
    BUDGET_TYPE: 'CATEGORY',
    BUDGET_MONTH: 12,
    BUDGET_YEAR: 2026,
    BUDGET_AMOUNT: 1000,
    ACTUAL_EXPENSES: 699,
    CURRENCY: 'INR',
    WARNING_THRESHOLD: 70,
    CRITICAL_THRESHOLD: 90,
  });
  assert.equal(safe.status, 'SAFE');
  assert.equal(safe.remainingBudget, 301);
  assert.equal(safe.exceededAmount, 0);

  const warn = budgetModel.computeBudgetMetrics({
    BUDGET_ID: 2,
    USER_ID: 1,
    CATEGORY_ID: 5,
    CATEGORY_NAME: 'Food',
    BUDGET_TYPE: 'CATEGORY',
    BUDGET_MONTH: 12,
    BUDGET_YEAR: 2026,
    BUDGET_AMOUNT: 1000,
    ACTUAL_EXPENSES: 750,
    CURRENCY: 'INR',
  });
  assert.equal(warn.status, 'WARNING');
  assert.equal(warn.utilisationPct, 75);

  const crit = budgetModel.computeBudgetMetrics({
    BUDGET_ID: 3,
    USER_ID: 1,
    CATEGORY_ID: 5,
    CATEGORY_NAME: 'Food',
    BUDGET_TYPE: 'CATEGORY',
    BUDGET_MONTH: 12,
    BUDGET_YEAR: 2026,
    BUDGET_AMOUNT: 1000,
    ACTUAL_EXPENSES: 950,
    CURRENCY: 'INR',
  });
  assert.equal(crit.status, 'CRITICAL');

  const exceeded = budgetModel.computeBudgetMetrics({
    BUDGET_ID: 4,
    USER_ID: 1,
    CATEGORY_ID: 5,
    CATEGORY_NAME: 'Food',
    BUDGET_TYPE: 'CATEGORY',
    BUDGET_MONTH: 12,
    BUDGET_YEAR: 2026,
    BUDGET_AMOUNT: 1000,
    ACTUAL_EXPENSES: 1250,
    CURRENCY: 'INR',
  });
  assert.equal(exceeded.status, 'EXCEEDED');
  assert.equal(exceeded.remainingBudget, -250);
  assert.equal(exceeded.exceededAmount, 250);
});

test('Budget summary separates OVERALL budget from CATEGORY budgets without double-counting', () => {
  const summary = budgetService.summarizeBudgets(
    [
      {
        budgetId: 1,
        budgetType: 'OVERALL',
        budgetAmount: 10000,
        actualExpenses: 7200,
        status: 'WARNING',
      },
      {
        budgetId: 2,
        budgetType: 'CATEGORY',
        budgetAmount: 4000,
        actualExpenses: 4500,
        status: 'EXCEEDED',
      },
      {
        budgetId: 3,
        budgetType: 'CATEGORY',
        budgetAmount: 3000,
        actualExpenses: 1500,
        status: 'SAFE',
      },
    ],
    7200
  );

  assert.equal(summary.totalMonthlyBudget, 10000);
  assert.equal(summary.totalActualExpenses, 7200);
  assert.equal(summary.remainingBudget, 2800);
  assert.equal(summary.categoryAllocatedSum, 7000);
  assert.equal(summary.exceededCount, 1);
});

test('Budget service rejects duplicate budgets and INCOME categories', async () => {
  const origCat = categoryModel.findAccessibleById;
  const origDup = budgetModel.findDuplicateBudget;

  try {
    categoryModel.findAccessibleById = async () => ({
      categoryId: 9,
      categoryName: 'Salary',
      categoryType: 'INCOME',
    });
    await assert.rejects(
      () =>
        budgetService.createBudget(1, {
          budgetType: 'CATEGORY',
          categoryId: 9,
          budgetMonth: 12,
          budgetYear: 2026,
          budgetAmount: 5000,
        }),
      (err) => err instanceof ApiError && err.statusCode === 400
    );

    categoryModel.findAccessibleById = async () => ({
      categoryId: 5,
      categoryName: 'Food',
      categoryType: 'EXPENSE',
    });
    budgetModel.findDuplicateBudget = async () => true;
    await assert.rejects(
      () =>
        budgetService.createBudget(1, {
          budgetType: 'CATEGORY',
          categoryId: 5,
          budgetMonth: 12,
          budgetYear: 2026,
          budgetAmount: 5000,
          currency: 'INR',
        }),
      (err) => err instanceof ApiError && err.statusCode === 409
    );
  } finally {
    categoryModel.findAccessibleById = origCat;
    budgetModel.findDuplicateBudget = origDup;
  }
});

test('Alert threshold logic handles 70%, 90%, 100% and deduplicates threshold keys', async () => {
  const res95 = alertService.determineCrossedThresholds({
    budgetId: 12,
    budgetName: 'Food Budget',
    budgetType: 'CATEGORY',
    budgetMonth: 12,
    budgetYear: 2026,
    budgetAmount: 1000,
    actualExpenses: 950,
    exceededAmount: 0,
    utilisationPct: 95,
    warningThreshold: 70,
    criticalThreshold: 90,
    currency: 'INR',
  });
  assert.equal(res95.crossed.length, 2);
  assert.equal(res95.stale.length, 1);
  assert.equal(res95.crossed[0].thresholdKey, 'BUDGET:12:2026-12:WARN');
  assert.equal(res95.crossed[1].thresholdKey, 'BUDGET:12:2026-12:CRIT');

  const origFindBudgets = budgetModel.findAllByUser;
  const origUpsert = alertModel.upsertAlert;
  const origDel = alertModel.deleteByThresholdKeys;
  const seenKeys = [];

  budgetModel.findAllByUser = async () => [
    {
      budgetId: 12,
      budgetName: 'Food Budget',
      budgetType: 'CATEGORY',
      budgetMonth: 12,
      budgetYear: 2026,
      budgetAmount: 1000,
      actualExpenses: 1100,
      exceededAmount: 100,
      utilisationPct: 110,
      warningThreshold: 70,
      criticalThreshold: 90,
      currency: 'INR',
    },
  ];
  alertModel.deleteByThresholdKeys = async () => {};
  alertModel.upsertAlert = async (payload) => {
    const isNew = !seenKeys.includes(payload.thresholdKey);
    if (isNew) seenKeys.push(payload.thresholdKey);
    return { created: isNew, alertId: seenKeys.length };
  };

  try {
    const firstPass = await alertService.evaluateBudgetsForPeriod(1, 12, 2026, 'INR');
    const secondPass = await alertService.evaluateBudgetsForPeriod(1, 12, 2026, 'INR');
    assert.equal(firstPass.length, 3);
    assert.equal(secondPass.length, 0);
  } finally {
    budgetModel.findAllByUser = origFindBudgets;
    alertModel.upsertAlert = origUpsert;
    alertModel.deleteByThresholdKeys = origDel;
  }
});

test('Intelligence service detects statistical unusual spending only with >= 3 prior months', () => {
  const insufficient = intelligenceService.analyzeSpendingBehavior({
    categoryMonthlyRows: [
      { categoryId: 1, categoryName: 'Food', yearMonth: '2026-10', totalExpenses: 100 },
      { categoryId: 1, categoryName: 'Food', yearMonth: '2026-11', totalExpenses: 120 },
      { categoryId: 1, categoryName: 'Food', yearMonth: '2026-12', totalExpenses: 900 },
    ],
  });
  assert.equal(insufficient.unusualCategorySpending.length, 0);

  const sufficient = intelligenceService.analyzeSpendingBehavior({
    categoryMonthlyRows: [
      { categoryId: 1, categoryName: 'Food', yearMonth: '2026-08', totalExpenses: 100 },
      { categoryId: 1, categoryName: 'Food', yearMonth: '2026-09', totalExpenses: 110 },
      { categoryId: 1, categoryName: 'Food', yearMonth: '2026-10', totalExpenses: 90 },
      { categoryId: 1, categoryName: 'Food', yearMonth: '2026-11', totalExpenses: 100 },
      { categoryId: 1, categoryName: 'Food', yearMonth: '2026-12', totalExpenses: 500 },
    ],
  });
  assert.equal(sufficient.unusualCategorySpending.length, 1);
  assert.equal(sufficient.unusualCategorySpending[0].categoryName, 'Food');
});

test('Goal & Savings formulas compute remaining, percentage, and handle zero targets safely', async () => {
  const goal = goalModel.computeGoalMetrics({
    GOAL_ID: 1,
    USER_ID: 1,
    GOAL_NAME: 'Emergency Fund',
    TARGET_AMOUNT: 50000,
    CURRENT_SAVED_AMOUNT: 20000,
    CURRENCY: 'INR',
    GOAL_STATUS: 'ACTIVE',
  });
  assert.equal(goal.remainingAmount, 30000);
  assert.equal(goal.progressPct, 40);

  await assert.rejects(
    () => goalService.createGoal(1, { goalName: 'Test', targetAmount: 0 }),
    ApiError
  );

  const sav = savingsService.calculateSavingsProgress(12000, 15000);
  assert.equal(sav.targetRemaining, 3000);
  assert.equal(sav.achievementPct, 80);

  const noTarget = savingsService.calculateSavingsProgress(5000, 0);
  assert.equal(noTarget.hasTarget, false);
  assert.equal(noTarget.achievementPct, 0);
});

test('Recurring service advances dates safely (including Jan 31 -> Feb) and blocks inactive/duplicate runs', async () => {
  const nextFeb = recurringService.computeNextExecutionDate(new Date(2025, 0, 31), 'MONTHLY');
  assert.equal(nextFeb.getFullYear(), 2025);
  assert.equal(nextFeb.getMonth(), 1);
  assert.equal(nextFeb.getDate(), 28);

  const pausedResult = await recurringService.processSingleRuleOccurrences(
    { recurringId: 1, isActive: false, nextExecutionDate: new Date('2025-01-01') },
    new Date('2025-02-01')
  );
  assert.equal(pausedResult.length, 0);

  const origExec = recurringModel.executeScheduledOccurrenceAtomic;
  let calls = 0;
  recurringModel.executeScheduledOccurrenceAtomic = async () => {
    calls += 1;
    if (calls > 1) {
      const err = new Error('ORA-00001: unique constraint');
      err.errorNum = 1;
      throw err;
    }
    return { executionId: 1, transactionId: 500 };
  };

  try {
    const executed = await recurringService.processSingleRuleOccurrences(
      {
        recurringId: 2,
        userId: 1,
        isActive: true,
        frequency: 'MONTHLY',
        transactionType: 'INCOME',
        currency: 'INR',
        nextExecutionDate: new Date(2025, 0, 1),
        endDate: null,
      },
      new Date(2025, 2, 1)
    );
    assert.equal(executed.length, 1);
  } finally {
    recurringModel.executeScheduledOccurrenceAtomic = origExec;
  }
});

test('Phase 4 HTTP endpoints enforce authentication (401 without token)', async () => {
  const server = app.listen(0);
  try {
    for (const path of [
      '/api/budgets',
      '/api/alerts',
      '/api/intelligence/analysis',
      '/api/goals',
      '/api/savings/summary',
      '/api/recurring-transactions',
    ]) {
      const res = await requestApp(server, 'GET', path);
      assert.equal(res.status, 401, `Expected 401 for unauthenticated ${path}`);
    }
  } finally {
    server.close();
  }
});
