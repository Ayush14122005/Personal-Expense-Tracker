const ApiError = require('./ApiError');

function parsePositiveInt(value, fieldName) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ApiError(400, `${fieldName} must be a positive integer.`);
  }
  return parsed;
}

function parsePositiveAmount(value, fieldName = 'amount') {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new ApiError(400, `${fieldName} must be a valid number greater than 0.`);
  }
  return Math.round(num * 100) / 100;
}

function parseNonNegativeAmount(value, fieldName = 'openingBalance') {
  if (value === undefined || value === null || value === '') {
    return 0;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new ApiError(400, `${fieldName} must be a valid non-negative number.`);
  }
  return Math.round(num * 100) / 100;
}

function parseTransactionType(value, required = true) {
  if ((value === undefined || value === null || value === '') && !required) {
    return null;
  }
  const normalized = String(value || '').trim().toUpperCase();
  if (normalized !== 'INCOME' && normalized !== 'EXPENSE') {
    throw new ApiError(400, "type must be either 'INCOME' or 'EXPENSE'.");
  }
  return normalized;
}

function parseDateValue(value, fieldName = 'transactionDate', required = true) {
  if ((value === undefined || value === null || value === '') && !required) {
    return null;
  }
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, `${fieldName} must be a valid ISO date or datetime.`);
  }
  return parsed;
}

function parseNonEmptyString(value, fieldName, maxLength = 255) {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    throw new ApiError(400, `${fieldName} is required.`);
  }
  if (trimmed.length > maxLength) {
    throw new ApiError(400, `${fieldName} must not exceed ${maxLength} characters.`);
  }
  return trimmed;
}

function parseOptionalString(value, maxLength = 255) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > maxLength) {
    throw new ApiError(400, `Field must not exceed ${maxLength} characters.`);
  }
  return trimmed;
}

function parseCurrency(value, defaultCurrency = 'INR') {
  if (value === undefined || value === null || String(value).trim() === '') {
    return defaultCurrency;
  }
  const normalized = String(value).trim().toUpperCase();
  if (!/^[A-Z]{3,10}$/.test(normalized)) {
    throw new ApiError(400, 'currency must be a valid 3-10 letter currency code (e.g., INR, USD).');
  }
  return normalized;
}

function parseEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new ApiError(400, 'Please provide a valid email address.');
  }
  return email;
}

module.exports = {
  parsePositiveInt,
  parsePositiveAmount,
  parseNonNegativeAmount,
  parseTransactionType,
  parseDateValue,
  parseNonEmptyString,
  parseOptionalString,
  parseCurrency,
  parseEmail,
};
