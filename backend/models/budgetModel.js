const { execute, oracledb } = require('../config/db');

function computeBudgetMetrics(row) {
  const budgetAmount = Number(row.BUDGET_AMOUNT || 0);
  const actualExpenses = Number(row.ACTUAL_EXPENSES || 0);
  const warningThreshold = Number(row.WARNING_THRESHOLD || 70);
  const criticalThreshold = Number(row.CRITICAL_THRESHOLD || 90);
  const remainingBudget = Number((budgetAmount - actualExpenses).toFixed(2));
  const utilisationPct =
    budgetAmount > 0 ? Number(((actualExpenses / budgetAmount) * 100).toFixed(2)) : 0;
  const exceededAmount =
    actualExpenses > budgetAmount ? Number((actualExpenses - budgetAmount).toFixed(2)) : 0;

  let status = 'SAFE';
  if (utilisationPct >= 100) status = 'EXCEEDED';
  else if (utilisationPct >= criticalThreshold) status = 'CRITICAL';
  else if (utilisationPct >= warningThreshold) status = 'WARNING';

  return {
    budgetId: row.BUDGET_ID,
    userId: row.USER_ID,
    categoryId: row.CATEGORY_ID,
    categoryName: row.CATEGORY_NAME || 'Overall Monthly Budget',
    budgetName:
      row.BUDGET_NAME ||
      (row.BUDGET_TYPE === 'OVERALL'
        ? 'Overall Monthly Budget'
        : `${row.CATEGORY_NAME || 'Category'} Budget`),
    budgetType: row.BUDGET_TYPE,
    budgetMonth: Number(row.BUDGET_MONTH),
    budgetYear: Number(row.BUDGET_YEAR),
    budgetAmount,
    currency: row.CURRENCY,
    warningThreshold,
    criticalThreshold,
    actualExpenses,
    remainingBudget,
    exceededAmount,
    utilisationPct,
    status,
    createdAt: row.CREATED_AT,
    updatedAt: row.UPDATED_AT,
  };
}

async function findAllByUser(userId, filters = {}) {
  const clauses = ['b.user_id = :userId'];
  const binds = { userId };

  if (filters.month) {
    clauses.push('b.budget_month = :month');
    binds.month = filters.month;
  }
  if (filters.year) {
    clauses.push('b.budget_year = :year');
    binds.year = filters.year;
  }
  if (filters.categoryId) {
    clauses.push('b.category_id = :categoryId');
    binds.categoryId = filters.categoryId;
  }
  if (filters.budgetType) {
    clauses.push('b.budget_type = :budgetType');
    binds.budgetType = filters.budgetType;
  }
  if (filters.currency) {
    clauses.push('UPPER(b.currency) = UPPER(:currency)');
    binds.currency = filters.currency;
  }
  if (filters.search) {
    clauses.push(
      `(LOWER(NVL(b.budget_name, '')) LIKE :searchPattern
        OR LOWER(NVL(c.category_name, 'overall monthly budget')) LIKE :searchPattern)`
    );
    binds.searchPattern = `%${filters.search.toLowerCase()}%`;
  }

  const sql = `
    SELECT
        b.budget_id,
        b.user_id,
        b.category_id,
        c.category_name,
        b.budget_name,
        b.budget_type,
        b.budget_month,
        b.budget_year,
        b.budget_amount,
        b.currency,
        b.warning_threshold,
        b.critical_threshold,
        b.created_at,
        b.updated_at,
        NVL((
          SELECT SUM(t.amount)
            FROM TRANSACTIONS t
           WHERE t.user_id = b.user_id
             AND t.transaction_type = 'EXPENSE'
             AND UPPER(t.currency) = UPPER(b.currency)
             AND EXTRACT(MONTH FROM t.transaction_date) = b.budget_month
             AND EXTRACT(YEAR FROM t.transaction_date) = b.budget_year
             AND (b.budget_type = 'OVERALL' OR t.category_id = b.category_id)
        ), 0) AS actual_expenses
      FROM MONTHLY_BUDGETS b
      LEFT JOIN CATEGORIES c ON b.category_id = c.category_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY b.budget_year DESC, b.budget_month DESC,
              CASE WHEN b.budget_type = 'OVERALL' THEN 0 ELSE 1 END,
              c.category_name ASC
  `;

  const result = await execute(sql, binds);
  return result.rows.map(computeBudgetMetrics);
}

async function findByIdAndUser(budgetId, userId) {
  const result = await execute(
    `SELECT
        b.budget_id,
        b.user_id,
        b.category_id,
        c.category_name,
        b.budget_name,
        b.budget_type,
        b.budget_month,
        b.budget_year,
        b.budget_amount,
        b.currency,
        b.warning_threshold,
        b.critical_threshold,
        b.created_at,
        b.updated_at,
        NVL((
          SELECT SUM(t.amount)
            FROM TRANSACTIONS t
           WHERE t.user_id = b.user_id
             AND t.transaction_type = 'EXPENSE'
             AND UPPER(t.currency) = UPPER(b.currency)
             AND EXTRACT(MONTH FROM t.transaction_date) = b.budget_month
             AND EXTRACT(YEAR FROM t.transaction_date) = b.budget_year
             AND (b.budget_type = 'OVERALL' OR t.category_id = b.category_id)
        ), 0) AS actual_expenses
      FROM MONTHLY_BUDGETS b
      LEFT JOIN CATEGORIES c ON b.category_id = c.category_id
     WHERE b.budget_id = :budgetId
       AND b.user_id = :userId`,
    { budgetId, userId }
  );
  return result.rows[0] ? computeBudgetMetrics(result.rows[0]) : null;
}

async function findDuplicateBudget(
  userId,
  { categoryId, budgetType, budgetMonth, budgetYear, currency },
  excludeBudgetId = null
) {
  let sql = `
    SELECT budget_id
      FROM MONTHLY_BUDGETS
     WHERE user_id = :userId
       AND NVL(category_id, 0) = :catVal
       AND budget_type = :budgetType
       AND budget_month = :budgetMonth
       AND budget_year = :budgetYear
       AND UPPER(currency) = UPPER(:currency)
  `;
  const binds = {
    userId,
    catVal: categoryId || 0,
    budgetType,
    budgetMonth,
    budgetYear,
    currency,
  };
  if (excludeBudgetId) {
    sql += ` AND budget_id <> :excludeBudgetId`;
    binds.excludeBudgetId = excludeBudgetId;
  }
  const result = await execute(sql, binds);
  return result.rows.length > 0;
}

async function create({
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
}) {
  const result = await execute(
    `INSERT INTO MONTHLY_BUDGETS (
        user_id, category_id, budget_name, budget_type,
        budget_month, budget_year, budget_amount, currency,
        warning_threshold, critical_threshold
     ) VALUES (
        :userId, :categoryId, :budgetName, :budgetType,
        :budgetMonth, :budgetYear, :budgetAmount, :currency,
        :warningThreshold, :criticalThreshold
     )
     RETURNING budget_id INTO :budgetId`,
    {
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
      budgetId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return findByIdAndUser(result.outBinds.budgetId[0], userId);
}

async function updateOwned(
  budgetId,
  userId,
  {
    categoryId,
    budgetName,
    budgetType,
    budgetMonth,
    budgetYear,
    budgetAmount,
    currency,
    warningThreshold,
    criticalThreshold,
  }
) {
  const result = await execute(
    `UPDATE MONTHLY_BUDGETS
        SET category_id        = :categoryId,
            budget_name        = :budgetName,
            budget_type        = :budgetType,
            budget_month       = :budgetMonth,
            budget_year        = :budgetYear,
            budget_amount      = :budgetAmount,
            currency           = :currency,
            warning_threshold  = :warningThreshold,
            critical_threshold = :criticalThreshold
      WHERE budget_id = :budgetId
        AND user_id = :userId`,
    {
      categoryId,
      budgetName,
      budgetType,
      budgetMonth,
      budgetYear,
      budgetAmount,
      currency,
      warningThreshold,
      criticalThreshold,
      budgetId,
      userId,
    }
  );
  if (result.rowsAffected === 0) return null;
  return findByIdAndUser(budgetId, userId);
}

async function removeOwned(budgetId, userId) {
  const result = await execute(
    `DELETE FROM MONTHLY_BUDGETS
      WHERE budget_id = :budgetId
        AND user_id = :userId`,
    { budgetId, userId }
  );
  return result.rowsAffected > 0;
}

async function getTotalPeriodExpenses(userId, month, year, currency) {
  const result = await execute(
    `SELECT NVL(SUM(amount), 0) AS TOTAL_EXPENSES
       FROM TRANSACTIONS
      WHERE user_id = :userId
        AND transaction_type = 'EXPENSE'
        AND EXTRACT(MONTH FROM transaction_date) = :month
        AND EXTRACT(YEAR FROM transaction_date) = :year
        AND UPPER(currency) = UPPER(:currency)`,
    { userId, month, year, currency }
  );
  return Number(result.rows[0]?.TOTAL_EXPENSES || 0);
}

module.exports = {
  computeBudgetMetrics,
  findAllByUser,
  findByIdAndUser,
  findDuplicateBudget,
  create,
  updateOwned,
  removeOwned,
  getTotalPeriodExpenses,
};
