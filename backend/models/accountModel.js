const { execute, oracledb } = require('../config/db');

function mapAccount(row) {
  if (!row) return null;
  const openingBalance = Number(row.OPENING_BALANCE || 0);
  const totalIncome = Number(row.TOTAL_INCOME || 0);
  const totalExpenses = Number(row.TOTAL_EXPENSES || 0);
  const mismatchCount = Number(row.MISMATCH_CURRENCY_COUNT || 0);
  const hasReliableBalance = mismatchCount === 0;

  return {
    accountId: row.ACCOUNT_ID,
    userId: row.USER_ID,
    accountName: row.ACCOUNT_NAME,
    accountType: row.ACCOUNT_TYPE,
    currency: row.CURRENCY,
    openingBalance,
    description: row.DESCRIPTION || '',
    totalIncome,
    totalExpenses,
    transactionCount: Number(row.TRANSACTION_COUNT || 0),
    currencyMismatchCount: mismatchCount,
    hasReliableBalance,
    currentBalance: hasReliableBalance
      ? Number((openingBalance + totalIncome - totalExpenses).toFixed(2))
      : null,
    createdAt: row.CREATED_AT,
  };
}

async function findAllByUser(userId, filters = {}) {
  let sql = `
    SELECT
        a.account_id,
        a.user_id,
        a.account_name,
        a.account_type,
        a.currency,
        a.opening_balance,
        a.description,
        a.created_at,
        NVL(SUM(CASE WHEN UPPER(t.currency) = UPPER(a.currency) AND t.transaction_type = 'INCOME'  THEN t.amount ELSE 0 END), 0) AS total_income,
        NVL(SUM(CASE WHEN UPPER(t.currency) = UPPER(a.currency) AND t.transaction_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0) AS total_expenses,
        SUM(CASE WHEN t.transaction_id IS NOT NULL AND UPPER(t.currency) <> UPPER(a.currency) THEN 1 ELSE 0 END) AS mismatch_currency_count,
        COUNT(t.transaction_id) AS transaction_count
      FROM ACCOUNTS a
      LEFT JOIN TRANSACTIONS t
        ON t.account_id = a.account_id
       AND t.user_id = a.user_id
     WHERE a.user_id = :userId
  `;
  const binds = { userId };

  if (filters.accountType) {
    sql += ` AND UPPER(a.account_type) = UPPER(:accountType)`;
    binds.accountType = filters.accountType;
  }

  if (filters.search) {
    sql += ` AND (LOWER(a.account_name) LIKE :searchPattern OR LOWER(NVL(a.description, '')) LIKE :searchPattern)`;
    binds.searchPattern = `%${filters.search.toLowerCase()}%`;
  }

  sql += `
     GROUP BY a.account_id, a.user_id, a.account_name, a.account_type, a.currency, a.opening_balance, a.description, a.created_at
     ORDER BY a.account_name ASC
  `;

  const result = await execute(sql, binds);
  return result.rows.map(mapAccount);
}

async function findByIdAndUser(accountId, userId) {
  const result = await execute(
    `SELECT
        a.account_id,
        a.user_id,
        a.account_name,
        a.account_type,
        a.currency,
        a.opening_balance,
        a.description,
        a.created_at,
        NVL(SUM(CASE WHEN UPPER(t.currency) = UPPER(a.currency) AND t.transaction_type = 'INCOME'  THEN t.amount ELSE 0 END), 0) AS total_income,
        NVL(SUM(CASE WHEN UPPER(t.currency) = UPPER(a.currency) AND t.transaction_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0) AS total_expenses,
        SUM(CASE WHEN t.transaction_id IS NOT NULL AND UPPER(t.currency) <> UPPER(a.currency) THEN 1 ELSE 0 END) AS mismatch_currency_count,
        COUNT(t.transaction_id) AS transaction_count
       FROM ACCOUNTS a
       LEFT JOIN TRANSACTIONS t
         ON t.account_id = a.account_id
        AND t.user_id = a.user_id
      WHERE a.account_id = :accountId
        AND a.user_id = :userId
      GROUP BY a.account_id, a.user_id, a.account_name, a.account_type, a.currency, a.opening_balance, a.description, a.created_at`,
    { accountId, userId }
  );
  return mapAccount(result.rows[0]);
}

async function create(
  { userId, accountName, accountType, currency, openingBalance, description = null },
  connection = null
) {
  const sql = `
    INSERT INTO ACCOUNTS (user_id, account_name, account_type, currency, opening_balance, description)
    VALUES (:userId, :accountName, :accountType, :currency, :openingBalance, :description)
    RETURNING account_id INTO :accountId
  `;
  const binds = {
    userId,
    accountName,
    accountType,
    currency,
    openingBalance,
    description,
    accountId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
  };

  const result = connection
    ? await connection.execute(sql, binds, { autoCommit: false })
    : await execute(sql, binds, { autoCommit: true });

  return {
    accountId: result.outBinds.accountId[0],
    userId,
    accountName,
    accountType,
    currency,
    openingBalance,
    description: description || '',
    totalIncome: 0,
    totalExpenses: 0,
    transactionCount: 0,
    currencyMismatchCount: 0,
    hasReliableBalance: true,
    currentBalance: openingBalance,
  };
}

async function updateOwned(
  accountId,
  userId,
  { accountName, accountType, currency, openingBalance, description = null }
) {
  const result = await execute(
    `UPDATE ACCOUNTS
        SET account_name    = :accountName,
            account_type    = :accountType,
            currency        = :currency,
            opening_balance = :openingBalance,
            description     = :description
      WHERE account_id = :accountId
        AND user_id = :userId`,
    { accountName, accountType, currency, openingBalance, description, accountId, userId }
  );
  if (result.rowsAffected === 0) return null;
  return findByIdAndUser(accountId, userId);
}

async function removeOwned(accountId, userId) {
  const result = await execute(
    `DELETE FROM ACCOUNTS
      WHERE account_id = :accountId
        AND user_id = :userId`,
    { accountId, userId }
  );
  return result.rowsAffected > 0;
}

module.exports = {
  findAllByUser,
  findByIdAndUser,
  create,
  updateOwned,
  removeOwned,
};
