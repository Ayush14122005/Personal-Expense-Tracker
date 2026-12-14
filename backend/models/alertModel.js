const { execute, oracledb } = require('../config/db');

function mapAlert(row) {
  if (!row) return null;
  return {
    alertId: row.ALERT_ID,
    userId: row.USER_ID,
    budgetId: row.BUDGET_ID,
    categoryId: row.CATEGORY_ID,
    categoryName: row.CATEGORY_NAME || null,
    alertType: row.ALERT_TYPE,
    severity: row.SEVERITY,
    alertTitle: row.ALERT_TITLE,
    description: row.DESCRIPTION,
    currentSpending: Number(row.CURRENT_SPENDING || 0),
    budgetAmount: Number(row.BUDGET_AMOUNT || 0),
    currency: row.CURRENCY,
    thresholdKey: row.THRESHOLD_KEY,
    isRead: Number(row.IS_READ) === 1,
    createdAt: row.CREATED_AT,
  };
}

async function findByUser(userId, { unreadOnly = false, limit = 50 } = {}) {
  let sql = `
    SELECT
        a.alert_id,
        a.user_id,
        a.budget_id,
        a.category_id,
        c.category_name,
        a.alert_type,
        a.severity,
        a.alert_title,
        a.description,
        a.current_spending,
        a.budget_amount,
        a.currency,
        a.threshold_key,
        a.is_read,
        a.created_at
      FROM BUDGET_ALERTS a
      LEFT JOIN CATEGORIES c ON a.category_id = c.category_id
     WHERE a.user_id = :userId
  `;
  if (unreadOnly) {
    sql += ` AND a.is_read = 0`;
  }
  sql += ` ORDER BY a.created_at DESC, a.alert_id DESC FETCH NEXT :limit ROWS ONLY`;

  const result = await execute(sql, { userId, limit });
  return result.rows.map(mapAlert);
}

async function countUnread(userId) {
  const result = await execute(
    `SELECT COUNT(*) AS UNREAD_COUNT
       FROM BUDGET_ALERTS
      WHERE user_id = :userId
        AND is_read = 0`,
    { userId }
  );
  return Number(result.rows[0]?.UNREAD_COUNT || 0);
}

async function upsertAlert({
  userId,
  budgetId = null,
  categoryId = null,
  alertType,
  severity,
  alertTitle,
  description,
  currentSpending = 0,
  budgetAmount = 0,
  currency = 'INR',
  thresholdKey,
}) {
  // Check existing first so we never duplicate alerts for the same crossed threshold
  const existing = await execute(
    `SELECT alert_id FROM BUDGET_ALERTS WHERE user_id = :userId AND threshold_key = :thresholdKey`,
    { userId, thresholdKey }
  );
  if (existing.rows.length > 0) {
    await execute(
      `UPDATE BUDGET_ALERTS
          SET current_spending = :currentSpending,
              budget_amount    = :budgetAmount,
              description      = :description
        WHERE alert_id = :alertId
          AND user_id = :userId`,
      {
        currentSpending,
        budgetAmount,
        description,
        alertId: existing.rows[0].ALERT_ID,
        userId,
      }
    );
    return { created: false, alertId: existing.rows[0].ALERT_ID };
  }

  const inserted = await execute(
    `INSERT INTO BUDGET_ALERTS (
        user_id, budget_id, category_id, alert_type, severity,
        alert_title, description, current_spending, budget_amount, currency, threshold_key
     ) VALUES (
        :userId, :budgetId, :categoryId, :alertType, :severity,
        :alertTitle, :description, :currentSpending, :budgetAmount, :currency, :thresholdKey
     )
     RETURNING alert_id INTO :alertId`,
    {
      userId,
      budgetId,
      categoryId,
      alertType,
      severity,
      alertTitle,
      description,
      currentSpending,
      budgetAmount,
      currency,
      thresholdKey,
      alertId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return { created: true, alertId: inserted.outBinds.alertId[0] };
}

async function deleteByThresholdKeys(userId, keys = []) {
  if (!keys || keys.length === 0) return;
  for (const thresholdKey of keys) {
    await execute(
      `DELETE FROM BUDGET_ALERTS WHERE user_id = :userId AND threshold_key = :thresholdKey`,
      { userId, thresholdKey }
    );
  }
}

async function markAsRead(alertId, userId) {
  const result = await execute(
    `UPDATE BUDGET_ALERTS
        SET is_read = 1
      WHERE alert_id = :alertId
        AND user_id = :userId`,
    { alertId, userId }
  );
  return result.rowsAffected > 0;
}

async function markAllAsRead(userId) {
  const result = await execute(
    `UPDATE BUDGET_ALERTS
        SET is_read = 1
      WHERE user_id = :userId
        AND is_read = 0`,
    { userId }
  );
  return result.rowsAffected || 0;
}

module.exports = {
  findByUser,
  countUnread,
  upsertAlert,
  deleteByThresholdKeys,
  markAsRead,
  markAllAsRead,
};
