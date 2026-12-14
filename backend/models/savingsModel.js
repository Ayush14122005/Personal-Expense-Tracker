const { execute, oracledb } = require('../config/db');

function mapTarget(row) {
  if (!row) return null;
  return {
    targetId: row.TARGET_ID,
    userId: row.USER_ID,
    targetMonth: Number(row.TARGET_MONTH),
    targetYear: Number(row.TARGET_YEAR),
    targetAmount: Number(row.TARGET_AMOUNT),
    currency: row.CURRENCY,
    notes: row.NOTES || '',
    createdAt: row.CREATED_AT,
    updatedAt: row.UPDATED_AT,
  };
}

async function findTargetForPeriod(userId, month, year, currency) {
  const result = await execute(
    `SELECT target_id, user_id, target_month, target_year, target_amount, currency, notes, created_at, updated_at
       FROM SAVINGS_TARGETS
      WHERE user_id = :userId
        AND target_month = :month
        AND target_year = :year
        AND UPPER(currency) = UPPER(:currency)`,
    { userId, month, year, currency }
  );
  return mapTarget(result.rows[0]);
}

async function findAllTargetsByUser(userId, currency = null) {
  let sql = `
    SELECT target_id, user_id, target_month, target_year, target_amount, currency, notes, created_at, updated_at
      FROM SAVINGS_TARGETS
     WHERE user_id = :userId
  `;
  const binds = { userId };
  if (currency) {
    sql += ` AND UPPER(currency) = UPPER(:currency)`;
    binds.currency = currency;
  }
  sql += ` ORDER BY target_year DESC, target_month DESC`;
  const result = await execute(sql, binds);
  return result.rows.map(mapTarget);
}

async function upsertTarget({ userId, targetMonth, targetYear, targetAmount, currency, notes }) {
  const existing = await findTargetForPeriod(userId, targetMonth, targetYear, currency);
  if (existing) {
    await execute(
      `UPDATE SAVINGS_TARGETS
          SET target_amount = :targetAmount,
              notes         = :notes
        WHERE target_id = :targetId
          AND user_id = :userId`,
      { targetAmount, notes, targetId: existing.targetId, userId }
    );
    return findTargetForPeriod(userId, targetMonth, targetYear, currency);
  }

  await execute(
    `INSERT INTO SAVINGS_TARGETS (user_id, target_month, target_year, target_amount, currency, notes)
     VALUES (:userId, :targetMonth, :targetYear, :targetAmount, :currency, :notes)
     RETURNING target_id INTO :targetId`,
    {
      userId,
      targetMonth,
      targetYear,
      targetAmount,
      currency,
      notes,
      targetId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return findTargetForPeriod(userId, targetMonth, targetYear, currency);
}

module.exports = {
  findTargetForPeriod,
  findAllTargetsByUser,
  upsertTarget,
};
