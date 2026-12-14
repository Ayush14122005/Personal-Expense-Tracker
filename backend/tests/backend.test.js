process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_unit_tests_only_12345';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

const app = require('../app');
const validators = require('../utils/validators');
const ApiError = require('../utils/ApiError');
const { mapOracleError } = require('../middleware/errorHandler');
const { parseCookieToken } = require('../middleware/authMiddleware');
const transactionService = require('../services/transactionService');
const categoryService = require('../services/categoryService');
const accountService = require('../services/accountService');
const summaryService = require('../services/summaryService');
const transactionModel = require('../models/transactionModel');
const accountModel = require('../models/accountModel');
const categoryModel = require('../models/categoryModel');
const summaryModel = require('../models/summaryModel');

function requestApp(server, method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const headers = {};
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch (_e) {
            parsed = raw;
          }
          resolve({ status: res.statusCode, body: parsed });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('Validators reject invalid amounts, types, dates, and emails', () => {
  assert.throws(() => validators.parsePositiveAmount(0), ApiError);
  assert.throws(() => validators.parsePositiveAmount(-150), ApiError);
  assert.throws(() => validators.parsePositiveAmount('abc'), ApiError);
  assert.equal(validators.parsePositiveAmount('123.456'), 123.46);

  assert.throws(() => validators.parseTransactionType('TRANSFER'), ApiError);
  assert.equal(validators.parseTransactionType('income'), 'INCOME');

  assert.throws(() => validators.parseDateValue('invalid-date'), ApiError);
  assert.throws(() => validators.parseEmail('bad-email'), ApiError);
  assert.equal(validators.parseEmail('User@Example.COM'), 'user@example.com');
});

test('Oracle errors map cleanly to HTTP status codes', () => {
  const dup = mapOracleError({ errorNum: 1, message: 'ORA-00001: unique constraint' });
  assert.equal(dup.statusCode, 409);

  const fk = mapOracleError({ errorNum: 2292, message: 'ORA-02292: child record found' });
  assert.equal(fk.statusCode, 409);

  const unconfigured = mapOracleError({ code: 'ORACLE_NOT_CONFIGURED', message: 'missing' });
  assert.equal(unconfigured.statusCode, 503);
});

test('Transaction filter parser enforces safe defaults, min/max amount, and limits', () => {
  const parsed = transactionService.parseTransactionFilters({
    page: '2',
    limit: '500',
    sortBy: 'amount',
    sortOrder: 'asc',
    search: 'coffee',
    subcategory: 'Cafe',
    minAmount: '10',
    maxAmount: '500',
  });
  assert.equal(parsed.pagination.page, 2);
  assert.equal(parsed.pagination.limit, 100);
  assert.equal(parsed.sorting.sortBy, 'amount');
  assert.equal(parsed.sorting.sortOrder, 'asc');
  assert.equal(parsed.filters.search, 'coffee');
  assert.equal(parsed.filters.subcategory, 'Cafe');
  assert.equal(parsed.filters.minAmount, 10);
  assert.equal(parsed.filters.maxAmount, 500);

  assert.throws(
    () => transactionService.parseTransactionFilters({ minAmount: '500', maxAmount: '100' }),
    ApiError
  );
});

test('Cookie parser extracts HttpOnly session cookie safely', () => {
  const token = parseCookieToken('foo=bar; pet_auth_cookie=abc.def.ghi; theme=dark');
  assert.equal(token, 'abc.def.ghi');
  assert.equal(parseCookieToken('other=123'), null);
});

test('Category service protects defaults, prevents duplicates, and blocks deleting used categories', async () => {
  const origFind = categoryModel.findAccessibleById;
  const origDup = categoryModel.findDuplicateInScope;
  categoryModel.findAccessibleById = async () => ({
    categoryId: 1,
    userId: null,
    categoryName: 'Food',
    categoryType: 'EXPENSE',
    isDefault: true,
    transactionCount: 0,
  });

  try {
    await assert.rejects(
      () => categoryService.updateCategory(10, 1, { categoryName: 'Changed' }),
      (err) => err instanceof ApiError && err.statusCode === 403
    );
    await assert.rejects(
      () => categoryService.deleteCategory(10, 1),
      (err) => err instanceof ApiError && err.statusCode === 403
    );

    categoryModel.findDuplicateInScope = async () => true;
    await assert.rejects(
      () => categoryService.createCategory(10, { categoryName: 'Food', categoryType: 'EXPENSE' }),
      (err) => err instanceof ApiError && err.statusCode === 409
    );

    categoryModel.findAccessibleById = async () => ({
      categoryId: 20,
      userId: 10,
      categoryName: 'Custom Cat',
      categoryType: 'EXPENSE',
      isDefault: false,
      transactionCount: 3,
    });
    await assert.rejects(
      () => categoryService.deleteCategory(10, 20),
      (err) => err instanceof ApiError && err.statusCode === 409
    );
  } finally {
    categoryModel.findAccessibleById = origFind;
    categoryModel.findDuplicateInScope = origDup;
  }
});

test('Account service blocks deleting accounts with linked transactions', async () => {
  const origFindAcc = accountModel.findByIdAndUser;
  accountModel.findByIdAndUser = async () => ({
    accountId: 5,
    userId: 1,
    accountName: 'Main Bank',
    transactionCount: 4,
  });

  try {
    await assert.rejects(
      () => accountService.deleteAccount(1, 5),
      (err) => err instanceof ApiError && err.statusCode === 409
    );
  } finally {
    accountModel.findByIdAndUser = origFindAcc;
  }
});

test('Summary service computes daily stats and validates YYYY-MM month format', async () => {
  const range = summaryService.parseMonthRange('2022-02');
  assert.equal(range.startDate.getFullYear(), 2022);
  assert.equal(range.startDate.getMonth(), 1);
  assert.equal(range.endDate.getDate(), 28);

  assert.throws(() => summaryService.parseMonthRange('2022-13'), ApiError);
  assert.throws(() => summaryService.parseMonthRange('bad'), ApiError);

  const origGetDaily = summaryModel.getDailySummary;
  summaryModel.getDailySummary = async () => [
    { dayDate: '2022-02-01', currency: 'INR', totalIncome: 1000, totalExpenses: 200, transactionCount: 2 },
    { dayDate: '2022-02-02', currency: 'INR', totalIncome: 0, totalExpenses: 800, transactionCount: 1 },
    { dayDate: '2022-02-03', currency: 'INR', totalIncome: 500, totalExpenses: 0, transactionCount: 1 },
  ];
  try {
    const res = await summaryService.getDailySummary(1, { month: '2022-02' });
    assert.equal(res.days.length, 3);
    assert.equal(res.statsByCurrency.length, 1);
    const inr = res.statsByCurrency[0];
    assert.equal(inr.activeSpendingDays, 2);
    assert.equal(inr.totalExpenses, 1000);
    assert.equal(inr.averageDailySpending, 500);
    assert.equal(inr.highestSpendingDay.dayDate, '2022-02-02');
    assert.equal(inr.lowestSpendingDay.dayDate, '2022-02-01');
  } finally {
    summaryModel.getDailySummary = origGetDaily;
  }
});

test('HTTP routes enforce auth, user isolation, and CRUD validation', async () => {
  const origAccFind = accountModel.findByIdAndUser;
  const origCatFind = categoryModel.findAccessibleById;
  const origTxCreate = transactionModel.create;
  const origTxFindAll = transactionModel.findAll;
  const origTxFindById = transactionModel.findByIdAndUser;

  accountModel.findByIdAndUser = async (accountId, userId) =>
    userId === 1 && accountId === 10
      ? { accountId: 10, userId: 1, accountName: 'CUB', currency: 'INR' }
      : null;

  categoryModel.findAccessibleById = async (categoryId) =>
    categoryId === 5
      ? { categoryId: 5, userId: null, categoryName: 'Food', categoryType: 'EXPENSE' }
      : { categoryId: 6, userId: null, categoryName: 'Salary', categoryType: 'INCOME' };

  transactionModel.create = async (payload) => ({ transactionId: 99, ...payload });
  transactionModel.findAll = async (userId, filters, pagination) => ({
    items: [{ transactionId: 99, userId, description: 'Lunch', amount: 150, transactionType: filters.type || 'EXPENSE' }],
    pagination: { ...pagination, totalItems: 1, totalPages: 1 },
  });
  transactionModel.findByIdAndUser = async (id, userId) =>
    id === 99 && userId === 1 ? { transactionId: 99, userId: 1 } : null;

  const server = app.listen(0);
  const user1Token = jwt.sign({ userId: 1, email: 'u1@test.com', fullName: 'User One' }, process.env.JWT_SECRET);
  const user2Token = jwt.sign({ userId: 2, email: 'u2@test.com', fullName: 'User Two' }, process.env.JWT_SECRET);

  try {
    // 1. Health endpoint works without auth
    const health = await requestApp(server, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.success, true);

    // 2. Unauthenticated request is rejected
    const unauth = await requestApp(server, 'GET', '/api/transactions');
    assert.equal(unauth.status, 401);

    // 3. Invalid negative amount is rejected with 400
    const badAmount = await requestApp(
      server,
      'POST',
      '/api/transactions',
      {
        accountId: 10,
        categoryId: 5,
        transactionDate: '2026-01-10',
        description: 'Lunch',
        amount: -50,
        transactionType: 'EXPENSE',
      },
      user1Token
    );
    assert.equal(badAmount.status, 400);

    // 4. Category type mismatch is rejected (INCOME category on EXPENSE endpoint)
    const mismatch = await requestApp(
      server,
      'POST',
      '/api/expenses',
      {
        accountId: 10,
        categoryId: 6,
        transactionDate: '2026-01-10',
        description: 'Wrong category',
        amount: 200,
      },
      user1Token
    );
    assert.equal(mismatch.status, 400);

    // 5. Valid transaction creation succeeds
    const created = await requestApp(
      server,
      'POST',
      '/api/transactions',
      {
        accountId: 10,
        categoryId: 5,
        transactionDate: '2026-01-10',
        description: 'Dinner',
        amount: 250,
        currency: 'INR',
        transactionType: 'EXPENSE',
      },
      user1Token
    );
    assert.equal(created.status, 201);
    assert.equal(created.body.data.transactionId, 99);

    // 6. User 2 cannot access User 1's transaction
    const crossUser = await requestApp(server, 'GET', '/api/transactions/99', null, user2Token);
    assert.equal(crossUser.status, 404);
  } finally {
    server.close();
    accountModel.findByIdAndUser = origAccFind;
    categoryModel.findAccessibleById = origCatFind;
    transactionModel.create = origTxCreate;
    transactionModel.findAll = origTxFindAll;
    transactionModel.findByIdAndUser = origTxFindById;
  }
});
