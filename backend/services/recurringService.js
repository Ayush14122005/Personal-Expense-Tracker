const recurringModel = require('../models/recurringModel');
const accountModel = require('../models/accountModel');
const categoryModel = require('../models/categoryModel');
const alertService = require('./alertService');
const ApiError = require('../utils/ApiError');
const {
  parsePositiveInt,
  parsePositiveAmount,
  parseTransactionType,
  parseDateValue,
  parseNonEmptyString,
  parseOptionalString,
  parseCurrency,
} = require('../utils/validators');

const VALID_FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'];
const VALID_REMINDER_STATUSES = ['UPCOMING', 'PAID', 'OVERDUE', 'DISMISSED'];

function computeNextExecutionDate(dateInput, frequency) {
  const d = new Date(dateInput);
  const origDay = d.getDate();

  if (frequency === 'DAILY') {
    d.setDate(d.getDate() + 1);
  } else if (frequency === 'WEEKLY') {
    d.setDate(d.getDate() + 7);
  } else if (frequency === 'MONTHLY') {
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    const maxDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(origDay, maxDays));
  } else if (frequency === 'YEARLY') {
    d.setFullYear(d.getFullYear() + 1);
  }
  d.setHours(0, 0, 0, 0);
  return d;
}

function parseFrequency(value) {
  const freq = String(value || '').trim().toUpperCase();
  if (!VALID_FREQUENCIES.includes(freq)) {
    throw new ApiError(400, `frequency must be one of: ${VALID_FREQUENCIES.join(', ')}.`);
  }
  return freq;
}

async function validateAndBuildRule(userId, body) {
  const accountId = parsePositiveInt(body.accountId, 'accountId');
  const categoryId = parsePositiveInt(body.categoryId, 'categoryId');
  const transactionType = parseTransactionType(body.transactionType || body.type, true);
  const description = parseNonEmptyString(body.description, 'description', 255);
  const amount = parsePositiveAmount(body.amount, 'amount');
  const frequency = parseFrequency(body.frequency);
  const startDate = parseDateValue(body.startDate, 'startDate', true);
  startDate.setHours(0, 0, 0, 0);

  const endDate = body.endDate ? parseDateValue(body.endDate, 'endDate', false) : null;
  if (endDate) {
    endDate.setHours(23, 59, 59, 999);
    if (endDate < startDate) {
      throw new ApiError(400, 'endDate cannot be earlier than startDate.');
    }
  }

  const nextExecutionDate = body.nextExecutionDate
    ? parseDateValue(body.nextExecutionDate, 'nextExecutionDate', false)
    : new Date(startDate);
  nextExecutionDate.setHours(0, 0, 0, 0);

  const [account, category] = await Promise.all([
    accountModel.findByIdAndUser(accountId, userId),
    categoryModel.findAccessibleById(categoryId, userId),
  ]);

  if (!account) throw new ApiError(404, 'Selected account was not found for your user.');
  if (!category) throw new ApiError(404, 'Selected category was not found.');
  if (category.categoryType !== transactionType) {
    throw new ApiError(
      400,
      `Category '${category.categoryName}' is ${category.categoryType}, which does not match ${transactionType}.`
    );
  }

  const currency = parseCurrency(body.currency, account.currency || 'INR');
  const isBillReminder = Boolean(body.isBillReminder);
  const notes = parseOptionalString(body.notes, 500);

  return {
    userId,
    accountId,
    categoryId,
    description,
    amount,
    currency,
    transactionType,
    frequency,
    startDate,
    endDate,
    nextExecutionDate,
    isBillReminder,
    notes,
  };
}

async function listRules(userId, query = {}) {
  const billReminderOnly = String(query.billReminderOnly || '').toLowerCase() === 'true';
  const [rules, executions] = await Promise.all([
    recurringModel.findAllByUser(userId, { billReminderOnly }),
    recurringModel.listExecutionsForUser(userId, 25),
  ]);
  return { rules, executions };
}

async function createRule(userId, body) {
  const payload = await validateAndBuildRule(userId, body);
  return recurringModel.create(payload);
}

async function updateRule(userId, idParam, body) {
  const recurringId = parsePositiveInt(idParam, 'recurringId');
  const existing = await recurringModel.findByIdAndUser(recurringId, userId);
  if (!existing) throw new ApiError(404, 'Recurring rule not found.');

  const merged = {
    accountId: body.accountId !== undefined ? body.accountId : existing.accountId,
    categoryId: body.categoryId !== undefined ? body.categoryId : existing.categoryId,
    transactionType:
      body.transactionType !== undefined ? body.transactionType : existing.transactionType,
    description: body.description !== undefined ? body.description : existing.description,
    amount: body.amount !== undefined ? body.amount : existing.amount,
    currency: body.currency !== undefined ? body.currency : existing.currency,
    frequency: body.frequency !== undefined ? body.frequency : existing.frequency,
    startDate: body.startDate !== undefined ? body.startDate : existing.startDate,
    endDate: body.endDate !== undefined ? body.endDate : existing.endDate,
    nextExecutionDate:
      body.nextExecutionDate !== undefined ? body.nextExecutionDate : existing.nextExecutionDate,
    isBillReminder:
      body.isBillReminder !== undefined ? body.isBillReminder : existing.isBillReminder,
    notes: body.notes !== undefined ? body.notes : existing.notes,
  };

  const payload = await validateAndBuildRule(userId, merged);
  return recurringModel.updateOwned(recurringId, userId, payload);
}

async function pauseRule(userId, idParam) {
  const recurringId = parsePositiveInt(idParam, 'recurringId');
  const updated = await recurringModel.setActiveState(recurringId, userId, false);
  if (!updated) throw new ApiError(404, 'Recurring rule not found.');
  return updated;
}

async function resumeRule(userId, idParam) {
  const recurringId = parsePositiveInt(idParam, 'recurringId');
  const updated = await recurringModel.setActiveState(recurringId, userId, true);
  if (!updated) throw new ApiError(404, 'Recurring rule not found.');
  return updated;
}

async function deleteRule(userId, idParam) {
  const recurringId = parsePositiveInt(idParam, 'recurringId');
  const deleted = await recurringModel.removeOwned(recurringId, userId);
  if (!deleted) throw new ApiError(404, 'Recurring rule not found.');
  return { deleted: true, recurringId };
}

async function setReminderStatus(userId, idParam, statusInput) {
  const recurringId = parsePositiveInt(idParam, 'recurringId');
  const status = String(statusInput || '').trim().toUpperCase();
  if (!VALID_REMINDER_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `reminderStatus must be one of: ${VALID_REMINDER_STATUSES.join(', ')}.`
    );
  }
  const updated = await recurringModel.updateReminderStatus(recurringId, userId, status);
  if (!updated) throw new ApiError(404, 'Bill reminder not found.');
  return updated;
}

async function processSingleRuleOccurrences(rule, asOfDate = new Date(), maxCatchUp = 12) {
  if (!rule.isActive) return [];

  const cutoff = new Date(asOfDate);
  cutoff.setHours(23, 59, 59, 999);

  let currentScheduled = new Date(rule.nextExecutionDate);
  currentScheduled.setHours(0, 0, 0, 0);

  const endBoundary = rule.endDate ? new Date(rule.endDate) : null;
  if (endBoundary) endBoundary.setHours(23, 59, 59, 999);

  const executed = [];
  let steps = 0;

  while (
    currentScheduled <= cutoff &&
    (!endBoundary || currentScheduled <= endBoundary) &&
    steps < maxCatchUp
  ) {
    const nextDate = computeNextExecutionDate(currentScheduled, rule.frequency);
    const shouldDeactivate = Boolean(endBoundary && nextDate > endBoundary);

    try {
      const outcome = await recurringModel.executeScheduledOccurrenceAtomic(
        rule,
        currentScheduled,
        nextDate,
        shouldDeactivate
      );
      executed.push({
        recurringId: rule.recurringId,
        scheduledDate: currentScheduled.toISOString().slice(0, 10),
        transactionId: outcome.transactionId,
      });

      if (rule.transactionType === 'EXPENSE') {
        try {
          await alertService.evaluateBudgetsForPeriod(
            rule.userId,
            currentScheduled.getMonth() + 1,
            currentScheduled.getFullYear(),
            rule.currency
          );
        } catch (_e) {
          // ignore alert side-effect errors
        }
      }
    } catch (err) {
      // Unique constraint ORA-00001 on RECURRING_EXECUTIONS prevents duplicate generation safely
      if (err.errorNum === 1 || String(err.message || '').includes('ORA-00001')) {
        break;
      }
      throw err;
    }

    currentScheduled = nextDate;
    steps += 1;
    if (shouldDeactivate) break;
  }

  return executed;
}

async function executeRuleManually(userId, idParam) {
  const recurringId = parsePositiveInt(idParam, 'recurringId');
  const rule = await recurringModel.findByIdAndUser(recurringId, userId);
  if (!rule) throw new ApiError(404, 'Recurring rule not found.');
  if (!rule.isActive) {
    throw new ApiError(400, 'Cannot execute a paused recurring rule. Resume it first.');
  }
  const scheduled = new Date(rule.nextExecutionDate);
  scheduled.setHours(0, 0, 0, 0);
  const nextDate = computeNextExecutionDate(scheduled, rule.frequency);
  const endBoundary = rule.endDate ? new Date(rule.endDate) : null;
  const shouldDeactivate = Boolean(endBoundary && nextDate > endBoundary);

  const outcome = await recurringModel.executeScheduledOccurrenceAtomic(
    rule,
    scheduled,
    nextDate,
    shouldDeactivate
  );
  if (rule.transactionType === 'EXPENSE') {
    try {
      await alertService.evaluateBudgetsForPeriod(
        userId,
        scheduled.getMonth() + 1,
        scheduled.getFullYear(),
        rule.currency
      );
    } catch (_e) {
      // ignore alert errors
    }
  }
  return outcome;
}

module.exports = {
  computeNextExecutionDate,
  listRules,
  createRule,
  updateRule,
  pauseRule,
  resumeRule,
  deleteRule,
  setReminderStatus,
  processSingleRuleOccurrences,
  executeRuleManually,
};
