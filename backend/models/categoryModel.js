const { execute, oracledb } = require('../config/db');

function mapCategory(row) {
  if (!row) return null;
  return {
    categoryId: row.CATEGORY_ID,
    userId: row.USER_ID,
    categoryName: row.CATEGORY_NAME,
    categoryType: row.CATEGORY_TYPE,
    description: row.DESCRIPTION || '',
    isDefault: row.USER_ID === null,
    transactionCount: Number(row.TRANSACTION_COUNT || 0),
    createdAt: row.CREATED_AT,
  };
}

async function findAllForUser(userId, categoryType = null, search = null) {
  let sql = `
    SELECT
        c.category_id,
        c.user_id,
        c.category_name,
        c.category_type,
        c.description,
        c.created_at,
        COUNT(t.transaction_id) AS transaction_count
      FROM CATEGORIES c
      LEFT JOIN TRANSACTIONS t
        ON t.category_id = c.category_id
       AND t.user_id = :userId
     WHERE (c.user_id IS NULL OR c.user_id = :userId)
  `;
  const binds = { userId };

  if (categoryType) {
    sql += ` AND c.category_type = :categoryType`;
    binds.categoryType = categoryType;
  }

  if (search) {
    sql += ` AND (LOWER(c.category_name) LIKE :searchPattern OR LOWER(NVL(c.description, '')) LIKE :searchPattern)`;
    binds.searchPattern = `%${search.toLowerCase()}%`;
  }

  sql += `
     GROUP BY c.category_id, c.user_id, c.category_name, c.category_type, c.description, c.created_at
     ORDER BY c.category_type ASC, CASE WHEN c.user_id IS NULL THEN 0 ELSE 1 END, c.category_name ASC
  `;

  const result = await execute(sql, binds);
  return result.rows.map(mapCategory);
}

async function findAccessibleById(categoryId, userId) {
  const result = await execute(
    `SELECT
        c.category_id,
        c.user_id,
        c.category_name,
        c.category_type,
        c.description,
        c.created_at,
        (SELECT COUNT(*) FROM TRANSACTIONS t WHERE t.category_id = c.category_id AND t.user_id = :userId) AS transaction_count
       FROM CATEGORIES c
      WHERE c.category_id = :categoryId
        AND (c.user_id IS NULL OR c.user_id = :userId)`,
    { categoryId, userId }
  );
  return mapCategory(result.rows[0]);
}

async function findDuplicateInScope(userId, categoryName, categoryType, excludeCategoryId = null) {
  let sql = `
    SELECT category_id
      FROM CATEGORIES
     WHERE (user_id IS NULL OR user_id = :userId)
       AND UPPER(category_name) = UPPER(:categoryName)
       AND category_type = :categoryType
  `;
  const binds = { userId, categoryName, categoryType };
  if (excludeCategoryId) {
    sql += ` AND category_id <> :excludeCategoryId`;
    binds.excludeCategoryId = excludeCategoryId;
  }
  const result = await execute(sql, binds);
  return result.rows.length > 0;
}

async function create({ userId, categoryName, categoryType, description }) {
  const result = await execute(
    `INSERT INTO CATEGORIES (user_id, category_name, category_type, description)
     VALUES (:userId, :categoryName, :categoryType, :description)
     RETURNING category_id INTO :categoryId`,
    {
      userId,
      categoryName,
      categoryType,
      description,
      categoryId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return findAccessibleById(result.outBinds.categoryId[0], userId);
}

async function updateOwned(categoryId, userId, { categoryName, categoryType, description }) {
  const result = await execute(
    `UPDATE CATEGORIES
        SET category_name = :categoryName,
            category_type = :categoryType,
            description   = :description
      WHERE category_id = :categoryId
        AND user_id = :userId`,
    { categoryName, categoryType, description, categoryId, userId }
  );
  if (result.rowsAffected === 0) return null;
  return findAccessibleById(categoryId, userId);
}

async function removeOwned(categoryId, userId) {
  const result = await execute(
    `DELETE FROM CATEGORIES
      WHERE category_id = :categoryId
        AND user_id = :userId`,
    { categoryId, userId }
  );
  return result.rowsAffected > 0;
}

module.exports = {
  findAllForUser,
  findAccessibleById,
  findDuplicateInScope,
  create,
  updateOwned,
  removeOwned,
};
