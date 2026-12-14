const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-sqlite-test-'));
const tempDbPath = path.join(tempDir, 'test_expense_tracker.db');

process.env.NODE_ENV = 'test';
process.env.DB_MODE = 'sqlite';
process.env.SQLITE_DB_PATH = tempDbPath;
process.env.JWT_SECRET = 'test_sqlite_integration_secret_32_characters_long';

const app = require('../app');
const { closePool, pingDatabase } = require('../config/db');
const recurringScheduler = require('../services/recurringScheduler');

let server;
let baseUrl;
let demoToken;
let newUserToken;

async function api(method, urlPath, body = null, token = null) {
  const headers = {};
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, headers: res.headers, payload };
}

test.before(async () => {
  const health = await pingDatabase();
  assert.equal(health.connected, true);
  assert.equal(health.mode, 'sqlite');

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closePool();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('SQLite Integration: Health check reports Local SQLite Oracle-compatible mode', async () => {
  const { status, payload } = await api('GET', '/health');
  assert.equal(status, 200);
  assert.equal(payload.success, true);
  assert.equal(payload.database.connected, true);
  assert.equal(payload.database.mode, 'sqlite');
});

test('SQLite Integration: Demo login loads all 277 cleaned Kaggle rows with exact totals', async () => {
  const login = await api('POST', '/auth/login', {
    email: 'demo@expensetracker.local',
    password: 'DemoUser@2026',
  });
  assert.equal(login.status, 200);
  assert.ok(login.payload.data.token);
  demoToken = login.payload.data.token;

  const txList = await api('GET', '/transactions?limit=10&page=1', null, demoToken);
  assert.equal(txList.status, 200);
  assert.equal(txList.payload.pagination.totalItems, 277);
  assert.equal(txList.payload.data.length, 10);

  const summary = await api('GET', '/summary', null, demoToken);
  assert.equal(summary.status, 200);
  const inr = summary.payload.data.find((c) => c.currency === 'INR');
  const usd = summary.payload.data.find((c) => c.currency === 'USD');
  assert.ok(inr && usd);
  assert.equal(inr.totalIncome, 54754);
  assert.equal(inr.totalExpenses, 57903.28);
  assert.equal(inr.totalTransactions, 276);
  assert.equal(usd.totalExpenses, 15);
  assert.equal(usd.totalTransactions, 1);

  const monthly = await api('GET', '/summary/monthly', null, demoToken);
  assert.equal(monthly.status, 200);
  assert.ok(monthly.payload.data.some((m) => m.yearMonth === '2022-02' && m.currency === 'INR'));
});

test('SQLite Integration: Register new user & enforce strict user data isolation', async () => {
  const reg = await api('POST', '/auth/register', {
    fullName: 'Integration Tester',
    email: 'tester.isolated@example.com',
    password: 'StrongPassword@123',
  });
  assert.equal(reg.status, 201);
  newUserToken = reg.payload.data.token;

  const myTx = await api('GET', '/transactions', null, newUserToken);
  assert.equal(myTx.status, 200);
  assert.equal(myTx.payload.pagination.totalItems, 0);

  // Attempting to read a demo transaction ID must fail with 404 for the isolated user
  const forbiddenTx = await api('GET', '/transactions/1', null, newUserToken);
  assert.equal(forbiddenTx.status, 404);
});

test('SQLite Integration: End-to-end Category, Account, Transaction CRUD, Budgets, Alerts, Goals, Recurring & Exports', async () => {
  // 1. Category create + duplicate check
  const catRes = await api(
    'POST',
    '/categories',
    { categoryName: 'Project Bonus', categoryType: 'INCOME', description: 'Work bonus' },
    newUserToken
  );
  assert.equal(catRes.status, 201);
  const incomeCategoryId = catRes.payload.data.categoryId;

  const dupCat = await api(
    'POST',
    '/categories',
    { categoryName: 'Project Bonus', categoryType: 'INCOME' },
    newUserToken
  );
  assert.ok(dupCat.status >= 400);

  const expCatRes = await api(
    'POST',
    '/categories',
    { categoryName: 'Cloud Hosting', categoryType: 'EXPENSE', description: 'Servers' },
    newUserToken
  );
  assert.equal(expCatRes.status, 201);
  const expenseCategoryId = expCatRes.payload.data.categoryId;

  // 2. Account create
  const accRes = await api(
    'POST',
    '/accounts',
    {
      accountName: 'Primary Test Bank',
      accountType: 'Bank Account',
      currency: 'INR',
      openingBalance: 10000,
    },
    newUserToken
  );
  assert.equal(accRes.status, 201);
  const accountId = accRes.payload.data.accountId;

  // 3. Create Budgets (Overall + Category) for 2026-12
  const overallBudget = await api(
    'POST',
    '/budgets',
    {
      budgetType: 'OVERALL',
      budgetName: 'Overall Dec 2026',
      budgetMonth: 12,
      budgetYear: 2026,
      budgetAmount: 5000,
      currency: 'INR',
    },
    newUserToken
  );
  assert.equal(overallBudget.status, 201);

  const catBudget = await api(
    'POST',
    '/budgets',
    {
      budgetType: 'CATEGORY',
      categoryId: expenseCategoryId,
      budgetName: 'Cloud Dec 2026',
      budgetMonth: 12,
      budgetYear: 2026,
      budgetAmount: 1000,
      currency: 'INR',
    },
    newUserToken
  );
  assert.equal(catBudget.status, 201);

  // 4. Add Income + Add Expense crossing 100% category budget -> triggers smart alert
  const incTx = await api(
    'POST',
    '/transactions',
    {
      type: 'INCOME',
      amount: 5000,
      transactionDate: '2026-12-05',
      description: 'Consulting Payment',
      categoryId: incomeCategoryId,
      accountId,
      currency: 'INR',
    },
    newUserToken
  );
  assert.equal(incTx.status, 201);

  const expTx = await api(
    'POST',
    '/transactions',
    {
      type: 'EXPENSE',
      amount: 1200,
      transactionDate: '2026-12-06',
      description: 'Cloud GPU invoice',
      categoryId: expenseCategoryId,
      accountId,
      currency: 'INR',
    },
    newUserToken
  );
  assert.equal(expTx.status, 201);
  const expTxId = expTx.payload.data.transactionId;

  // Check Account Balance = 10000 + 5000 - 1200 = 13800
  const accCheck = await api('GET', '/accounts', null, newUserToken);
  assert.equal(accCheck.status, 200);
  const testAcc = accCheck.payload.data.find((a) => a.accountId === accountId);
  assert.ok(testAcc);
  assert.equal(testAcc.currentBalance, 13800);

  // Check Budget Utilization & Alerts
  const budgetSummary = await api('GET', '/budgets/summary?month=12&year=2026&currency=INR', null, newUserToken);
  assert.equal(budgetSummary.status, 200);
  assert.equal(budgetSummary.payload.data.exceededCount, 1);

  const alertsRes = await api('GET', '/alerts', null, newUserToken);
  assert.equal(alertsRes.status, 200);
  assert.ok(alertsRes.payload.data.alerts.length >= 1);
  assert.ok(alertsRes.payload.data.alerts.some((a) => a.severity === 'EXCEEDED'));

  // 5. Edit & Delete Transaction
  const editTx = await api(
    'PUT',
    `/transactions/${expTxId}`,
    { amount: 1100, description: 'Updated Cloud invoice' },
    newUserToken
  );
  assert.equal(editTx.status, 200);
  assert.equal(editTx.payload.data.amount, 1100);

  // 6. Financial Goal + Contribution (separate from expense total)
  const goalRes = await api(
    'POST',
    '/goals',
    {
      goalName: 'Workstation Upgrade',
      targetAmount: 10000,
      currency: 'INR',
    },
    newUserToken
  );
  assert.equal(goalRes.status, 201);
  const goalId = goalRes.payload.data.goalId;

  const contribRes = await api(
    'POST',
    `/goals/${goalId}/contributions`,
    { amount: 2500, notes: 'Month 1 allocation' },
    newUserToken
  );
  assert.equal(contribRes.status, 201);
  assert.equal(contribRes.payload.data.goal.currentSavedAmount, 2500);
  assert.equal(contribRes.payload.data.goal.progressPct, 25);

  // Verify expense total stayed 1100 (goal contribution not treated as expense)
  const summaryAfter = await api('GET', '/summary?currency=INR', null, newUserToken);
  assert.equal(summaryAfter.payload.data[0].totalExpenses, 1100);

  // 7. Savings target
  const savRes = await api(
    'PUT',
    '/savings/target',
    { month: 12, year: 2026, targetAmount: 3500, currency: 'INR' },
    newUserToken
  );
  assert.equal(savRes.status, 200);

  // 8. Recurring Transaction & Scheduler Duplicate Guard
  const pastDue = new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);
  const recRes = await api(
    'POST',
    '/recurring-transactions',
    {
      accountId,
      categoryId: expenseCategoryId,
      description: 'Daily Server Snapshot',
      amount: 100,
      currency: 'INR',
      type: 'EXPENSE',
      frequency: 'MONTHLY',
      startDate: pastDue,
      nextExecutionDate: pastDue,
      isBillReminder: true,
    },
    newUserToken
  );
  assert.equal(recRes.status, 201);

  const run1 = await recurringScheduler.runDueRecurringPass();
  assert.ok(run1.executedCount >= 1);
  // Running again immediately must NOT double-execute the same occurrence
  const run2 = await recurringScheduler.runDueRecurringPass();
  assert.equal(run2.executedCount, 0);

  // 9. Report exports (CSV, XLSX, PDF)
  const csvExport = await api('GET', '/reports/export?format=csv', null, demoToken);
  assert.equal(csvExport.status, 200);
  assert.ok(csvExport.headers.get('content-type').includes('text/csv'));

  const xlsxExport = await api('GET', '/reports/export?format=excel', null, demoToken);
  assert.equal(xlsxExport.status, 200);
  assert.ok(xlsxExport.payload.byteLength > 500);

  const pdfExport = await api('GET', '/reports/export?format=pdf', null, demoToken);
  assert.equal(pdfExport.status, 200);
  assert.ok(pdfExport.headers.get('content-type').includes('application/pdf'));
  assert.ok(pdfExport.payload.byteLength > 500);
});
