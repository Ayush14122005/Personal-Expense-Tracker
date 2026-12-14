const transactionModel = require('../models/transactionModel');
const accountModel = require('../models/accountModel');
const categoryModel = require('../models/categoryModel');
const alertService = require('./alertService');
const ApiError = require('../utils/ApiError');
const {
  parsePositiveInt,
  parsePositiveAmount,
  parseNonNegativeAmount,
  parseTransactionType,
  parseDateValue,
  parseNonEmptyString,
  parseOptionalString,
  parseCurrency,
} = require('../utils/validators');

function parseTransactionFilters(query = {}, forcedType = null) {
  const filters = {};

  if (forcedType) {
    filters.type = parseTransactionType(forcedType, true);
  } else if (query.type) {
    filters.type = parseTransactionType(query.type, false);
  }

  if (query.categoryId) {
    filters.categoryId = parsePositiveInt(query.categoryId, 'categoryId');
  }
  if (query.accountId) {
    filters.accountId = parsePositiveInt(query.accountId, 'accountId');
  }
  if (query.currency) {
    filters.currency = parseCurrency(query.currency);
  }
  if (query.subcategory) {
    filters.subcategory = String(query.subcategory).trim();
  }
  if (query.minAmount !== undefined && query.minAmount !== '') {
    filters.minAmount = parseNonNegativeAmount(query.minAmount, 'minAmount');
  }
  if (query.maxAmount !== undefined && query.maxAmount !== '') {
    filters.maxAmount = parseNonNegativeAmount(query.maxAmount, 'maxAmount');
  }
  if (
    filters.minAmount !== undefined &&
    filters.maxAmount !== undefined &&
    filters.minAmount > filters.maxAmount
  ) {
    throw new ApiError(400, 'minAmount cannot be greater than maxAmount.');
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
  if (query.search) {
    filters.search = String(query.search).trim();
  }

  const page = query.page ? parsePositiveInt(query.page, 'page') : 1;
  const rawLimit = query.limit ? parsePositiveInt(query.limit, 'limit') : 20;
  const limit = Math.min(rawLimit, 100);

  const sortBy = query.sortBy === 'amount' ? 'amount' : 'date';
  const sortOrder = String(query.sortOrder || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';

  return {
    filters,
    pagination: { page, limit },
    sorting: { sortBy, sortOrder },
  };
}

async function validateAndBuildPayload(userId, body, forcedType = null) {
  const transactionType = forcedType
    ? parseTransactionType(forcedType, true)
    : parseTransactionType(body.transactionType || body.type, true);

  const amount = parsePositiveAmount(body.amount, 'amount');
  const transactionDate = parseDateValue(body.transactionDate || body.date, 'transactionDate', true);
  const description = parseNonEmptyString(body.description, 'description', 255);
  const subcategory = parseOptionalString(body.subcategory, 100);
  const notes = parseOptionalString(body.notes, 500);
  const accountId = parsePositiveInt(body.accountId, 'accountId');
  const categoryId = parsePositiveInt(body.categoryId, 'categoryId');

  const [account, category] = await Promise.all([
    accountModel.findByIdAndUser(accountId, userId),
    categoryModel.findAccessibleById(categoryId, userId),
  ]);

  if (!account) {
    throw new ApiError(404, 'Selected account was not found for your user.');
  }
  if (!category) {
    throw new ApiError(404, 'Selected category was not found.');
  }
  if (category.categoryType !== transactionType) {
    throw new ApiError(
      400,
      `Category '${category.categoryName}' is of type ${category.categoryType}, which does not match ${transactionType}.`
    );
  }

  const currency = parseCurrency(body.currency, account.currency || 'INR');

  return {
    userId,
    accountId,
    categoryId,
    transactionDate,
    description,
    subcategory,
    amount,
    currency,
    transactionType,
    notes,
  };
}

async function listTransactions(userId, query, forcedType = null) {
  const { filters, pagination, sorting } = parseTransactionFilters(query, forcedType);
  return transactionModel.findAll(userId, filters, pagination, sorting);
}

async function getTransactionById(userId, idParam) {
  const transactionId = parsePositiveInt(idParam, 'transactionId');
  const tx = await transactionModel.findByIdAndUser(transactionId, userId);
  if (!tx) {
    throw new ApiError(404, 'Transaction not found.');
  }
  return tx;
}

async function evaluateBudgetAlertsSafely(userId, txDate, currency) {
  try {
    if (!txDate) return;
    const d = new Date(txDate);
    if (Number.isNaN(d.getTime())) return;
    await alertService.evaluateBudgetsForPeriod(
      userId,
      d.getMonth() + 1,
      d.getFullYear(),
      currency
    );
  } catch (_err) {
    // Do not block transaction CRUD if alert table is not yet initialized
  }
}

async function createTransaction(userId, body, forcedType = null) {
  const payload = await validateAndBuildPayload(userId, body, forcedType);
  const created = await transactionModel.create(payload);
  if (created.transactionType === 'EXPENSE') {
    await evaluateBudgetAlertsSafely(userId, created.transactionDate, created.currency);
  }
  return created;
}

async function updateTransaction(userId, idParam, body, forcedType = null) {
  const transactionId = parsePositiveInt(idParam, 'transactionId');
  const existing = await transactionModel.findByIdAndUser(transactionId, userId);
  if (!existing) {
    throw new ApiError(404, 'Transaction not found.');
  }

  const merged = {
    accountId: body.accountId !== undefined ? body.accountId : existing.accountId,
    categoryId: body.categoryId !== undefined ? body.categoryId : existing.categoryId,
    transactionDate:
      body.transactionDate !== undefined
        ? body.transactionDate
        : body.date !== undefined
        ? body.date
        : existing.transactionDate,
    description: body.description !== undefined ? body.description : existing.description,
    subcategory: body.subcategory !== undefined ? body.subcategory : existing.subcategory,
    amount: body.amount !== undefined ? body.amount : existing.amount,
    currency: body.currency !== undefined ? body.currency : existing.currency,
    transactionType:
      forcedType || body.transactionType || body.type || existing.transactionType,
    notes: body.notes !== undefined ? body.notes : existing.notes,
  };

  const payload = await validateAndBuildPayload(userId, merged, forcedType);
  const updated = await transactionModel.updateOwned(transactionId, userId, payload);
  await evaluateBudgetAlertsSafely(userId, existing.transactionDate, existing.currency);
  await evaluateBudgetAlertsSafely(userId, updated.transactionDate, updated.currency);
  return updated;
}

async function deleteTransaction(userId, idParam) {
  const transactionId = parsePositiveInt(idParam, 'transactionId');
  const existing = await transactionModel.findByIdAndUser(transactionId, userId);
  if (!existing) {
    throw new ApiError(404, 'Transaction not found.');
  }
  const deleted = await transactionModel.removeOwned(transactionId, userId);
  if (!deleted) {
    throw new ApiError(404, 'Transaction not found.');
  }
  if (existing.transactionType === 'EXPENSE') {
    await evaluateBudgetAlertsSafely(userId, existing.transactionDate, existing.currency);
  }
  return { deleted: true, transactionId };
}

module.exports = {
  parseTransactionFilters,
  listTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
