const { execute, oracledb } = require('../config/db');

function mapTransaction(row) {
  if (!row) return null;
  return {
    transactionId: row.TRANSACTION_ID,
    userId: row.USER_ID,
    accountId: row.ACCOUNT_ID,
    accountName: row.ACCOUNT_NAME,
    accountType: row.ACCOUNT_TYPE,
    categoryId: row.CATEGORY_ID,
    categoryName: row.CATEGORY_NAME,
    transactionDate: row.TRANSACTION_DATE,
    description: row.DESCRIPTION,
    subcategory: row.SUBCATEGORY || '',
    amount: Number(row.AMOUNT),
    currency: row.CURRENCY,
    transactionType: row.TRANSACTION_TYPE,
    notes: row.NOTES || '',
    createdAt: row.CREATED_AT,
    updatedAt: row.UPDATED_AT,
  };
}

function buildFilterWhere(userId, filters = {}) {
  const clauses = ['t.user_id = :userId'];
  const binds = { userId };

  if (filters.type) {
    clauses.push('t.transaction_type = :type');
    binds.type = filters.type;
  }

  if (filters.categoryId) {
    clauses.push('t.category_id = :categoryId');
    binds.categoryId = filters.categoryId;
  }

  if (filters.accountId) {
    clauses.push('t.account_id = :accountId');
    binds.accountId = filters.accountId;
  }

  if (filters.currency) {
    clauses.push('UPPER(t.currency) = UPPER(:currency)');
    binds.currency = filters.currency;
  }

  if (filters.subcategory) {
    clauses.push("LOWER(NVL(t.subcategory, '')) LIKE :subcategoryPattern");
    binds.subcategoryPattern = `%${filters.subcategory.toLowerCase()}%`;
  }

  if (filters.minAmount !== undefined && filters.minAmount !== null) {
    clauses.push('t.amount >= :minAmount');
    binds.minAmount = filters.minAmount;
  }

  if (filters.maxAmount !== undefined && filters.maxAmount !== null) {
    clauses.push('t.amount <= :maxAmount');
    binds.maxAmount = filters.maxAmount;
  }

  if (filters.startDate) {
    clauses.push('t.transaction_date >= :startDate');
    binds.startDate = filters.startDate;
  }

  if (filters.endDate) {
    clauses.push('t.transaction_date <= :endDate');
    binds.endDate = filters.endDate;
  }

  if (filters.search) {
    clauses.push(
      `(TO_CHAR(t.transaction_id) LIKE :searchPattern
        OR LOWER(t.description) LIKE :searchPattern
        OR LOWER(NVL(t.subcategory, '')) LIKE :searchPattern
        OR LOWER(NVL(t.notes, '')) LIKE :searchPattern
        OR LOWER(c.category_name) LIKE :searchPattern
        OR LOWER(a.account_name) LIKE :searchPattern)`
    );
    binds.searchPattern = `%${filters.search.toLowerCase()}%`;
  }

  return {
    whereSql: clauses.join(' AND '),
    binds,
  };
}

async function findAll(userId, filters = {}, pagination = {}, sorting = {}) {
  const { whereSql, binds } = buildFilterWhere(userId, filters);

  const page = pagination.page || 1;
  const limit = pagination.limit || 20;
  const offset = (page - 1) * limit;

  const sortColumn = sorting.sortBy === 'amount' ? 't.amount' : 't.transaction_date';
  const sortDirection = sorting.sortOrder === 'asc' ? 'ASC' : 'DESC';

  const countSql = `
    SELECT COUNT(*) AS TOTAL_COUNT
      FROM TRANSACTIONS t
      JOIN ACCOUNTS a   ON t.account_id = a.account_id
      JOIN CATEGORIES c ON t.category_id = c.category_id
     WHERE ${whereSql}
  `;

  const dataSql = `
    SELECT
        t.transaction_id,
        t.user_id,
        t.account_id,
        a.account_name,
        a.account_type,
        t.category_id,
        c.category_name,
        t.transaction_date,
        t.description,
        t.subcategory,
        t.amount,
        t.currency,
        t.transaction_type,
        t.notes,
        t.created_at,
        t.updated_at
      FROM TRANSACTIONS t
      JOIN ACCOUNTS a   ON t.account_id = a.account_id
      JOIN CATEGORIES c ON t.category_id = c.category_id
     WHERE ${whereSql}
     ORDER BY ${sortColumn} ${sortDirection}, t.transaction_id DESC
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY
  `;

  const [countRes, dataRes] = await Promise.all([
    execute(countSql, binds),
    execute(dataSql, { ...binds, offset, limit }),
  ]);

  const totalItems = Number(countRes.rows[0]?.TOTAL_COUNT || 0);
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  return {
    items: dataRes.rows.map(mapTransaction),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
    },
  };
}

async function findByIdAndUser(transactionId, userId) {
  const result = await execute(
    `SELECT
        t.transaction_id,
        t.user_id,
        t.account_id,
        a.account_name,
        a.account_type,
        t.category_id,
        c.category_name,
        t.transaction_date,
        t.description,
        t.subcategory,
        t.amount,
        t.currency,
        t.transaction_type,
        t.notes,
        t.created_at,
        t.updated_at
      FROM TRANSACTIONS t
      JOIN ACCOUNTS a   ON t.account_id = a.account_id
      JOIN CATEGORIES c ON t.category_id = c.category_id
     WHERE t.transaction_id = :transactionId
       AND t.user_id = :userId`,
    { transactionId, userId }
  );
  return mapTransaction(result.rows[0]);
}

async function create({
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
}) {
  const result = await execute(
    `INSERT INTO TRANSACTIONS (
        user_id, account_id, category_id, transaction_date,
        description, subcategory, amount, currency, transaction_type, notes
     ) VALUES (
        :userId, :accountId, :categoryId, :transactionDate,
        :description, :subcategory, :amount, :currency, :transactionType, :notes
     )
     RETURNING transaction_id INTO :transactionId`,
    {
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
      transactionId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return findByIdAndUser(result.outBinds.transactionId[0], userId);
}

async function updateOwned(
  transactionId,
  userId,
  {
    accountId,
    categoryId,
    transactionDate,
    description,
    subcategory,
    amount,
    currency,
    transactionType,
    notes,
  }
) {
  const result = await execute(
    `UPDATE TRANSACTIONS
        SET account_id       = :accountId,
            category_id      = :categoryId,
            transaction_date = :transactionDate,
            description      = :description,
            subcategory      = :subcategory,
            amount           = :amount,
            currency         = :currency,
            transaction_type = :transactionType,
            notes            = :notes
      WHERE transaction_id = :transactionId
        AND user_id = :userId`,
    {
      accountId,
      categoryId,
      transactionDate,
      description,
      subcategory,
      amount,
      currency,
      transactionType,
      notes,
      transactionId,
      userId,
    }
  );
  if (result.rowsAffected === 0) return null;
  return findByIdAndUser(transactionId, userId);
}

async function removeOwned(transactionId, userId) {
  const result = await execute(
    `DELETE FROM TRANSACTIONS
      WHERE transaction_id = :transactionId
        AND user_id = :userId`,
    { transactionId, userId }
  );
  return result.rowsAffected > 0;
}

module.exports = {
  findAll,
  findByIdAndUser,
  create,
  updateOwned,
  removeOwned,
  buildFilterWhere,
};
