const { execute } = require('../config/db');

function buildDateCurrencyWhere(userId, filters = {}) {
  const clauses = ['t.user_id = :userId'];
  const binds = { userId };

  if (filters.startDate) {
    clauses.push('t.transaction_date >= :startDate');
    binds.startDate = filters.startDate;
  }
  if (filters.endDate) {
    clauses.push('t.transaction_date <= :endDate');
    binds.endDate = filters.endDate;
  }
  if (filters.currency) {
    clauses.push('UPPER(t.currency) = UPPER(:currency)');
    binds.currency = filters.currency;
  }
  if (filters.accountId) {
    clauses.push('t.account_id = :accountId');
    binds.accountId = filters.accountId;
  }
  if (filters.categoryId) {
    clauses.push('t.category_id = :categoryId');
    binds.categoryId = filters.categoryId;
  }
  if (filters.type) {
    clauses.push('t.transaction_type = :type');
    binds.type = filters.type;
  }

  return { whereSql: clauses.join(' AND '), binds };
}

async function getOverallSummaryByCurrency(userId, filters = {}) {
  const { whereSql, binds } = buildDateCurrencyWhere(userId, filters);
  const result = await execute(
    `SELECT
        t.currency,
        NVL(SUM(CASE WHEN t.transaction_type = 'INCOME'  THEN t.amount ELSE 0 END), 0) AS total_income,
        NVL(SUM(CASE WHEN t.transaction_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0) AS total_expenses,
        NVL(SUM(CASE WHEN t.transaction_type = 'INCOME'  THEN t.amount ELSE -t.amount END), 0) AS net_savings,
        NVL(AVG(CASE WHEN t.transaction_type = 'INCOME'  THEN t.amount END), 0) AS avg_income,
        NVL(AVG(CASE WHEN t.transaction_type = 'EXPENSE' THEN t.amount END), 0) AS avg_expense,
        SUM(CASE WHEN t.transaction_type = 'INCOME'  THEN 1 ELSE 0 END) AS income_count,
        SUM(CASE WHEN t.transaction_type = 'EXPENSE' THEN 1 ELSE 0 END) AS expense_count,
        COUNT(*) AS total_transactions,
        COUNT(DISTINCT TO_CHAR(t.transaction_date, 'YYYY-MM')) AS active_months
      FROM TRANSACTIONS t
     WHERE ${whereSql}
     GROUP BY t.currency
     ORDER BY t.currency ASC`,
    binds
  );

  return result.rows.map((row) => {
    const totalIncome = Number(row.TOTAL_INCOME || 0);
    const totalExpenses = Number(row.TOTAL_EXPENSES || 0);
    const netSavings = Number(row.NET_SAVINGS || 0);
    const activeMonths = Number(row.ACTIVE_MONTHS || 0);
    const savingsRate = totalIncome > 0 ? Number(((netSavings / totalIncome) * 100).toFixed(2)) : 0;
    const averageMonthlyExpenses =
      activeMonths > 0 ? Number((totalExpenses / activeMonths).toFixed(2)) : 0;

    return {
      currency: row.CURRENCY,
      totalIncome,
      totalExpenses,
      netSavings,
      savingsRate,
      averageIncome: Number(Number(row.AVG_INCOME || 0).toFixed(2)),
      averageExpense: Number(Number(row.AVG_EXPENSE || 0).toFixed(2)),
      averageMonthlyExpenses,
      incomeCount: Number(row.INCOME_COUNT || 0),
      expenseCount: Number(row.EXPENSE_COUNT || 0),
      totalTransactions: Number(row.TOTAL_TRANSACTIONS || 0),
      activeMonths,
    };
  });
}

async function getLatestTransaction(userId, filters = {}) {
  const { whereSql, binds } = buildDateCurrencyWhere(userId, filters);
  const result = await execute(
    `SELECT
        t.transaction_id,
        t.transaction_date,
        t.description,
        t.amount,
        t.currency,
        t.transaction_type,
        c.category_name,
        a.account_name
      FROM TRANSACTIONS t
      JOIN CATEGORIES c ON t.category_id = c.category_id
      JOIN ACCOUNTS a   ON t.account_id = a.account_id
     WHERE ${whereSql}
     ORDER BY t.transaction_date DESC, t.transaction_id DESC
     FETCH FIRST 1 ROWS ONLY`,
    binds
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    transactionId: row.TRANSACTION_ID,
    transactionDate: row.TRANSACTION_DATE,
    description: row.DESCRIPTION,
    amount: Number(row.AMOUNT),
    currency: row.CURRENCY,
    transactionType: row.TRANSACTION_TYPE,
    categoryName: row.CATEGORY_NAME,
    accountName: row.ACCOUNT_NAME,
  };
}

async function getMonthlySummary(userId, filters = {}) {
  const { whereSql, binds } = buildDateCurrencyWhere(userId, filters);
  const result = await execute(
    `SELECT
        TO_CHAR(t.transaction_date, 'YYYY-MM') AS year_month,
        t.currency,
        NVL(SUM(CASE WHEN t.transaction_type = 'INCOME'  THEN t.amount ELSE 0 END), 0) AS total_income,
        NVL(SUM(CASE WHEN t.transaction_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0) AS total_expenses,
        NVL(SUM(CASE WHEN t.transaction_type = 'INCOME'  THEN t.amount ELSE -t.amount END), 0) AS net_savings,
        COUNT(*) AS transaction_count
      FROM TRANSACTIONS t
     WHERE ${whereSql}
     GROUP BY TO_CHAR(t.transaction_date, 'YYYY-MM'), t.currency
     ORDER BY year_month DESC, t.currency ASC`,
    binds
  );

  return result.rows.map((row) => ({
    yearMonth: row.YEAR_MONTH,
    currency: row.CURRENCY,
    totalIncome: Number(row.TOTAL_INCOME || 0),
    totalExpenses: Number(row.TOTAL_EXPENSES || 0),
    netSavings: Number(row.NET_SAVINGS || 0),
    transactionCount: Number(row.TRANSACTION_COUNT || 0),
  }));
}

async function getCategorySummary(userId, filters = {}) {
  const { whereSql, binds } = buildDateCurrencyWhere(userId, filters);
  const result = await execute(
    `SELECT
        c.category_id,
        c.category_name,
        t.transaction_type,
        t.currency,
        NVL(SUM(t.amount), 0) AS total_amount,
        NVL(AVG(t.amount), 0) AS average_amount,
        COUNT(*) AS transaction_count
      FROM TRANSACTIONS t
      JOIN CATEGORIES c ON t.category_id = c.category_id
     WHERE ${whereSql}
     GROUP BY c.category_id, c.category_name, t.transaction_type, t.currency
     ORDER BY t.transaction_type ASC, total_amount DESC`,
    binds
  );

  return result.rows.map((row) => ({
    categoryId: row.CATEGORY_ID,
    categoryName: row.CATEGORY_NAME,
    transactionType: row.TRANSACTION_TYPE,
    currency: row.CURRENCY,
    totalAmount: Number(row.TOTAL_AMOUNT || 0),
    averageAmount: Number(Number(row.AVERAGE_AMOUNT || 0).toFixed(2)),
    transactionCount: Number(row.TRANSACTION_COUNT || 0),
  }));
}

async function getAccountSummary(userId, filters = {}) {
  const { whereSql, binds } = buildDateCurrencyWhere(userId, filters);
  const result = await execute(
    `SELECT
        a.account_id,
        a.account_name,
        a.account_type,
        t.currency,
        NVL(SUM(CASE WHEN t.transaction_type = 'INCOME'  THEN t.amount ELSE 0 END), 0) AS total_income,
        NVL(SUM(CASE WHEN t.transaction_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0) AS total_expenses,
        NVL(SUM(CASE WHEN t.transaction_type = 'INCOME'  THEN t.amount ELSE -t.amount END), 0) AS net_flow,
        COUNT(*) AS transaction_count
      FROM TRANSACTIONS t
      JOIN ACCOUNTS a ON t.account_id = a.account_id
     WHERE ${whereSql}
     GROUP BY a.account_id, a.account_name, a.account_type, t.currency
     ORDER BY total_expenses DESC, a.account_name ASC`,
    binds
  );

  return result.rows.map((row) => ({
    accountId: row.ACCOUNT_ID,
    accountName: row.ACCOUNT_NAME,
    accountType: row.ACCOUNT_TYPE,
    currency: row.CURRENCY,
    totalIncome: Number(row.TOTAL_INCOME || 0),
    totalExpenses: Number(row.TOTAL_EXPENSES || 0),
    netFlow: Number(row.NET_FLOW || 0),
    transactionCount: Number(row.TRANSACTION_COUNT || 0),
  }));
}

async function getDailySummary(userId, filters = {}) {
  const { whereSql, binds } = buildDateCurrencyWhere(userId, filters);
  const result = await execute(
    `SELECT
        TO_CHAR(t.transaction_date, 'YYYY-MM-DD') AS day_date,
        t.currency,
        NVL(SUM(CASE WHEN t.transaction_type = 'INCOME'  THEN t.amount ELSE 0 END), 0) AS total_income,
        NVL(SUM(CASE WHEN t.transaction_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0) AS total_expenses,
        COUNT(*) AS transaction_count
      FROM TRANSACTIONS t
     WHERE ${whereSql}
     GROUP BY TO_CHAR(t.transaction_date, 'YYYY-MM-DD'), t.currency
     ORDER BY day_date ASC, t.currency ASC`,
    binds
  );

  return result.rows.map((row) => ({
    dayDate: row.DAY_DATE,
    currency: row.CURRENCY,
    totalIncome: Number(row.TOTAL_INCOME || 0),
    totalExpenses: Number(row.TOTAL_EXPENSES || 0),
    transactionCount: Number(row.TRANSACTION_COUNT || 0),
  }));
}

module.exports = {
  getOverallSummaryByCurrency,
  getLatestTransaction,
  getMonthlySummary,
  getCategorySummary,
  getAccountSummary,
  getDailySummary,
};
