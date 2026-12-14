process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_unit_tests_only_12345';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

const app = require('../app');
const ApiError = require('../utils/ApiError');
const exportFormatters = require('../utils/exportFormatters');
const reportService = require('../services/reportService');
const summaryModel = require('../models/summaryModel');
const transactionModel = require('../models/transactionModel');
const { createRateLimiter } = require('../middleware/rateLimiter');

function requestRaw(server, method, path, token = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    const req = http.request(
      { hostname: '127.0.0.1', port: addr.port, path, method, headers },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            buffer: Buffer.concat(chunks),
          })
        );
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test('Export formatters neutralize formula injection and produce valid CSV, XLSX, and PDF buffers', async () => {
  assert.equal(exportFormatters.sanitizeSpreadsheetCell('=CMD()'), "'=CMD()");
  assert.equal(exportFormatters.sanitizeSpreadsheetCell('+123'), "'+123");
  assert.equal(exportFormatters.sanitizeSpreadsheetCell('Normal text'), 'Normal text');

  const cols = [
    { header: 'Description', key: 'desc', width: 20 },
    { header: 'Amount', key: 'amount', width: 12 },
  ];
  const rows = [
    { desc: '=HYPERLINK("http://bad")', amount: 150 },
    { desc: 'Lunch, Team', amount: 250.5 },
  ];

  const csvBuf = exportFormatters.generateCsvBuffer(cols, rows);
  const csvStr = csvBuf.toString('utf-8');
  assert.ok(csvStr.includes("'=HYPERLINK"));
  assert.ok(csvStr.includes('"Lunch, Team"'));

  const xlsxBuf = await exportFormatters.generateExcelBuffer({
    title: 'Test Report',
    subtitle: 'Unit test',
    columns: cols,
    rows,
  });
  // XLSX files are ZIP archives starting with PK
  assert.equal(xlsxBuf.slice(0, 2).toString('utf-8'), 'PK');

  const pdfBuf = await exportFormatters.generatePdfBuffer({
    title: 'Test PDF',
    subtitle: 'Unit test',
    summaryLines: ['INR: Income 500, Expenses 150, Net Savings 350'],
    columns: cols,
    rows,
  });
  assert.equal(pdfBuf.slice(0, 5).toString('utf-8'), '%PDF-');
});

test('Report service validates query parameters and exports all 3 formats via HTTP', async () => {
  assert.throws(() => reportService.parseReportQuery({ format: 'xml' }), ApiError);
  assert.throws(() => reportService.parseReportQuery({ reportType: 'unknown' }), ApiError);

  const origOverall = summaryModel.getOverallSummaryByCurrency;
  const origFindTx = transactionModel.findAll;

  summaryModel.getOverallSummaryByCurrency = async () => [
    {
      currency: 'INR',
      totalIncome: 5000,
      totalExpenses: 1200,
      netSavings: 3800,
      savingsRate: 76,
    },
  ];
  transactionModel.findAll = async () => ({
    items: [
      {
        transactionId: 101,
        transactionDate: '2026-12-01T10:00:00Z',
        description: 'Metro Pass',
        categoryName: 'Transportation',
        accountName: 'Bank Account',
        transactionType: 'EXPENSE',
        amount: 1200,
        currency: 'INR',
      },
    ],
    pagination: { page: 1, limit: 5000, totalItems: 1, totalPages: 1 },
  });

  const server = app.listen(0);
  const token = jwt.sign({ userId: 1, email: 'u1@test.com', fullName: 'User One' }, process.env.JWT_SECRET);

  try {
    const unauth = await requestRaw(server, 'GET', '/api/reports/export?format=csv');
    assert.equal(unauth.status, 401);

    const csvRes = await requestRaw(server, 'GET', '/api/reports/export?reportType=transactions&format=csv', token);
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.headers['content-type'].includes('text/csv'));
    assert.ok(csvRes.buffer.toString('utf-8').includes('Metro Pass'));

    const xlsxRes = await requestRaw(server, 'GET', '/api/reports/export?reportType=transactions&format=excel', token);
    assert.equal(xlsxRes.status, 200);
    assert.equal(xlsxRes.buffer.slice(0, 2).toString('utf-8'), 'PK');

    const pdfRes = await requestRaw(server, 'GET', '/api/reports/export?reportType=transactions&format=pdf', token);
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.buffer.slice(0, 5).toString('utf-8'), '%PDF-');
  } finally {
    server.close();
    summaryModel.getOverallSummaryByCurrency = origOverall;
    transactionModel.findAll = origFindTx;
  }
});

test('Rate limiter blocks excessive requests with HTTP 429', () => {
  const limiter = createRateLimiter({ windowMs: 60000, max: 2, skipInTest: false });
  let nextCount = 0;
  let lastStatus = null;

  const mockReq = { ip: '127.0.0.9' };
  const makeRes = () => ({
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      lastStatus = code;
      return { json: () => {} };
    },
  });

  limiter(mockReq, makeRes(), () => {
    nextCount += 1;
  });
  limiter(mockReq, makeRes(), () => {
    nextCount += 1;
  });
  limiter(mockReq, makeRes(), () => {
    nextCount += 1;
  });

  assert.equal(nextCount, 2);
  assert.equal(lastStatus, 429);
});
