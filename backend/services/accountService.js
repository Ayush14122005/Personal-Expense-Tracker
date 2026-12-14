const accountModel = require('../models/accountModel');
const ApiError = require('../utils/ApiError');
const {
  parsePositiveInt,
  parseNonEmptyString,
  parseOptionalString,
  parseCurrency,
  parseNonNegativeAmount,
} = require('../utils/validators');

async function listAccounts(userId, query = {}) {
  const filters = {};
  if (query.type || query.accountType) {
    filters.accountType = String(query.type || query.accountType).trim();
  }
  if (query.search) {
    filters.search = String(query.search).trim();
  }
  return accountModel.findAllByUser(userId, filters);
}

async function createAccount(userId, body) {
  const accountName = parseNonEmptyString(body.accountName, 'accountName', 120);
  const accountType = parseNonEmptyString(body.accountType || 'Bank Account', 'accountType', 50);
  const currency = parseCurrency(body.currency, 'INR');
  const openingBalance = parseNonNegativeAmount(body.openingBalance, 'openingBalance');
  const description = parseOptionalString(body.description, 255);

  return accountModel.create({
    userId,
    accountName,
    accountType,
    currency,
    openingBalance,
    description,
  });
}

async function updateAccount(userId, idParam, body) {
  const accountId = parsePositiveInt(idParam, 'accountId');
  const existing = await accountModel.findByIdAndUser(accountId, userId);
  if (!existing) {
    throw new ApiError(404, 'Account not found.');
  }

  const accountName = parseNonEmptyString(
    body.accountName !== undefined ? body.accountName : existing.accountName,
    'accountName',
    120
  );
  const accountType = parseNonEmptyString(
    body.accountType !== undefined ? body.accountType : existing.accountType,
    'accountType',
    50
  );
  const currency = parseCurrency(
    body.currency !== undefined ? body.currency : existing.currency,
    existing.currency
  );
  const openingBalance =
    body.openingBalance !== undefined
      ? parseNonNegativeAmount(body.openingBalance, 'openingBalance')
      : existing.openingBalance;
  const description =
    body.description !== undefined
      ? parseOptionalString(body.description, 255)
      : existing.description || null;

  return accountModel.updateOwned(accountId, userId, {
    accountName,
    accountType,
    currency,
    openingBalance,
    description,
  });
}

async function deleteAccount(userId, idParam) {
  const accountId = parsePositiveInt(idParam, 'accountId');
  const existing = await accountModel.findByIdAndUser(accountId, userId);
  if (!existing) {
    throw new ApiError(404, 'Account not found.');
  }
  if (existing.transactionCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete '${existing.accountName}' because it has ${existing.transactionCount} linked transaction(s).`
    );
  }
  const deleted = await accountModel.removeOwned(accountId, userId);
  if (!deleted) {
    throw new ApiError(404, 'Account not found.');
  }
  return { deleted: true, accountId };
}

module.exports = {
  listAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
};
