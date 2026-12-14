const { execute, oracledb, withTransaction } = require('../config/db');

function mapRecurring(row) {
  if (!row) return null;
  const nextDate = row.NEXT_EXECUTION_DATE ? new Date(row.NEXT_EXECUTION_DATE) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let computedReminderStatus = row.REMINDER_STATUS || 'UPCOMING';
  if (
    Number(row.IS_BILL_REMINDER) === 1 &&
    Number(row.IS_ACTIVE) === 1 &&
    computedReminderStatus === 'UPCOMING' &&
    nextDate &&
    nextDate < today
  ) {
    computedReminderStatus = 'OVERDUE';
  }

  return {
    recurringId: row.RECURRING_ID,
    userId: row.USER_ID,
    accountId: row.ACCOUNT_ID,
    accountName: row.ACCOUNT_NAME,
    categoryId: row.CATEGORY_ID,
    categoryName: row.CATEGORY_NAME,
    description: row.DESCRIPTION,
    amount: Number(row.AMOUNT),
    currency: row.CURRENCY,
    transactionType: row.TRANSACTION_TYPE,
    frequency: row.FREQUENCY,
    startDate: row.START_DATE,
    endDate: row.END_DATE,
    nextExecutionDate: row.NEXT_EXECUTION_DATE,
    lastExecutedAt: row.LAST_EXECUTED_AT,
    isActive: Number(row.IS_ACTIVE) === 1,
    isBillReminder: Number(row.IS_BILL_REMINDER) === 1,
    reminderStatus: computedReminderStatus,
    notes: row.NOTES || '',
    executionCount: Number(row.EXECUTION_COUNT || 0),
    createdAt: row.CREATED_AT,
    updatedAt: row.UPDATED_AT,
  };
}

async function findAllByUser(userId, { billReminderOnly = false } = {}) {
  let sql = `
    SELECT
        r.recurring_id,
        r.user_id,
        r.account_id,
        a.account_name,
        r.category_id,
        c.category_name,
        r.description,
        r.amount,
        r.currency,
        r.transaction_type,
        r.frequency,
        r.start_date,
        r.end_date,
        r.next_execution_date,
        r.last_executed_at,
        r.is_active,
        r.is_bill_reminder,
        r.reminder_status,
        r.notes,
        r.created_at,
        r.updated_at,
        COUNT(e.execution_id) AS execution_count
      FROM RECURRING_TRANSACTIONS r
      JOIN ACCOUNTS a   ON r.account_id = a.account_id
      JOIN CATEGORIES c ON r.category_id = c.category_id
      LEFT JOIN RECURRING_EXECUTIONS e ON e.recurring_id = r.recurring_id
     WHERE r.user_id = :userId
  `;
  if (billReminderOnly) {
    sql += ` AND r.is_bill_reminder = 1`;
  }
  sql += `
     GROUP BY r.recurring_id, r.user_id, r.account_id, a.account_name, r.category_id, c.category_name,
              r.description, r.amount, r.currency, r.transaction_type, r.frequency, r.start_date,
              r.end_date, r.next_execution_date, r.last_executed_at, r.is_active,
              r.is_bill_reminder, r.reminder_status, r.notes, r.created_at, r.updated_at
     ORDER BY r.is_active DESC, r.next_execution_date ASC
  `;

  const result = await execute(sql, { userId });
  return result.rows.map(mapRecurring);
}

async function findByIdAndUser(recurringId, userId) {
  const result = await execute(
    `SELECT
        r.recurring_id,
        r.user_id,
        r.account_id,
        a.account_name,
        r.category_id,
        c.category_name,
        r.description,
        r.amount,
        r.currency,
        r.transaction_type,
        r.frequency,
        r.start_date,
        r.end_date,
        r.next_execution_date,
        r.last_executed_at,
        r.is_active,
        r.is_bill_reminder,
        r.reminder_status,
        r.notes,
        r.created_at,
        r.updated_at,
        (SELECT COUNT(*) FROM RECURRING_EXECUTIONS e WHERE e.recurring_id = r.recurring_id) AS execution_count
       FROM RECURRING_TRANSACTIONS r
       JOIN ACCOUNTS a   ON r.account_id = a.account_id
       JOIN CATEGORIES c ON r.category_id = c.category_id
      WHERE r.recurring_id = :recurringId
        AND r.user_id = :userId`,
    { recurringId, userId }
  );
  return mapRecurring(result.rows[0]);
}

async function create({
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
}) {
  const result = await execute(
    `INSERT INTO RECURRING_TRANSACTIONS (
        user_id, account_id, category_id, description, amount, currency,
        transaction_type, frequency, start_date, end_date, next_execution_date,
        is_active, is_bill_reminder, reminder_status, notes
     ) VALUES (
        :userId, :accountId, :categoryId, :description, :amount, :currency,
        :transactionType, :frequency, :startDate, :endDate, :nextExecutionDate,
        1, :isBillReminder, 'UPCOMING', :notes
     )
     RETURNING recurring_id INTO :recurringId`,
    {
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
      isBillReminder: isBillReminder ? 1 : 0,
      notes,
      recurringId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return findByIdAndUser(result.outBinds.recurringId[0], userId);
}

async function updateOwned(
  recurringId,
  userId,
  {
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
  }
) {
  const result = await execute(
    `UPDATE RECURRING_TRANSACTIONS
        SET account_id          = :accountId,
            category_id         = :categoryId,
            description         = :description,
            amount              = :amount,
            currency            = :currency,
            transaction_type    = :transactionType,
            frequency           = :frequency,
            start_date          = :startDate,
            end_date            = :endDate,
            next_execution_date = :nextExecutionDate,
            is_bill_reminder    = :isBillReminder,
            notes               = :notes
      WHERE recurring_id = :recurringId
        AND user_id = :userId`,
    {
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
      isBillReminder: isBillReminder ? 1 : 0,
      notes,
      recurringId,
      userId,
    }
  );
  if (result.rowsAffected === 0) return null;
  return findByIdAndUser(recurringId, userId);
}

async function setActiveState(recurringId, userId, isActive) {
  const result = await execute(
    `UPDATE RECURRING_TRANSACTIONS
        SET is_active = :isActive
      WHERE recurring_id = :recurringId
        AND user_id = :userId`,
    { isActive: isActive ? 1 : 0, recurringId, userId }
  );
  if (result.rowsAffected === 0) return null;
  return findByIdAndUser(recurringId, userId);
}

async function updateReminderStatus(recurringId, userId, reminderStatus) {
  const result = await execute(
    `UPDATE RECURRING_TRANSACTIONS
        SET reminder_status = :reminderStatus
      WHERE recurring_id = :recurringId
        AND user_id = :userId`,
    { reminderStatus, recurringId, userId }
  );
  if (result.rowsAffected === 0) return null;
  return findByIdAndUser(recurringId, userId);
}

async function removeOwned(recurringId, userId) {
  const result = await execute(
    `DELETE FROM RECURRING_TRANSACTIONS WHERE recurring_id = :recurringId AND user_id = :userId`,
    { recurringId, userId }
  );
  return result.rowsAffected > 0;
}

async function findAllDueActiveRules(asOfDate = new Date()) {
  const cutoff = new Date(asOfDate);
  cutoff.setHours(23, 59, 59, 999);

  const result = await execute(
    `SELECT
        r.recurring_id,
        r.user_id,
        r.account_id,
        a.account_name,
        r.category_id,
        c.category_name,
        r.description,
        r.amount,
        r.currency,
        r.transaction_type,
        r.frequency,
        r.start_date,
        r.end_date,
        r.next_execution_date,
        r.last_executed_at,
        r.is_active,
        r.is_bill_reminder,
        r.reminder_status,
        r.notes,
        r.created_at,
        r.updated_at,
        0 AS execution_count
      FROM RECURRING_TRANSACTIONS r
      JOIN ACCOUNTS a   ON r.account_id = a.account_id
      JOIN CATEGORIES c ON r.category_id = c.category_id
     WHERE r.is_active = 1
       AND r.next_execution_date <= :cutoff
       AND (r.end_date IS NULL OR r.next_execution_date <= r.end_date)`,
    { cutoff }
  );
  return result.rows.map(mapRecurring);
}

async function executeScheduledOccurrenceAtomic(rule, scheduledDate, nextExecutionDate, shouldDeactivate) {
  return withTransaction(async (conn) => {
    const schedDay = new Date(scheduledDate);
    schedDay.setHours(0, 0, 0, 0);

    // 1. Insert execution guard first (UQ_REC_EXEC_DATE blocks duplicates atomically)
    const execInsert = await conn.execute(
      `INSERT INTO RECURRING_EXECUTIONS (recurring_id, user_id, scheduled_date)
       VALUES (:recurringId, :userId, :schedDay)
       RETURNING execution_id INTO :executionId`,
      {
        recurringId: rule.recurringId,
        userId: rule.userId,
        schedDay,
        executionId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    const executionId = execInsert.outBinds.executionId[0];

    // 2. Insert real transaction into TRANSACTIONS
    const txInsert = await conn.execute(
      `INSERT INTO TRANSACTIONS (
          user_id, account_id, category_id, transaction_date,
          description, subcategory, amount, currency, transaction_type, notes
       ) VALUES (
          :userId, :accountId, :categoryId, :txDate,
          :description, 'Recurring', :amount, :currency, :txType, :notes
       )
       RETURNING transaction_id INTO :txId`,
      {
        userId: rule.userId,
        accountId: rule.accountId,
        categoryId: rule.categoryId,
        txDate: schedDay,
        description: rule.description,
        amount: rule.amount,
        currency: rule.currency,
        txType: rule.transactionType,
        notes: rule.notes ? `${rule.notes} (Auto-generated)` : 'Auto-generated from recurring rule',
        txId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    const transactionId = txInsert.outBinds.txId[0];

    // 3. Link execution record to transaction
    await conn.execute(
      `UPDATE RECURRING_EXECUTIONS
          SET transaction_id = :transactionId
        WHERE execution_id = :executionId`,
      { transactionId, executionId }
    );

    // 4. Advance next_execution_date & deactivate if past end_date
    await conn.execute(
      `UPDATE RECURRING_TRANSACTIONS
          SET next_execution_date = :nextExecutionDate,
              last_executed_at    = SYSTIMESTAMP,
              is_active           = :isActive,
              reminder_status     = CASE WHEN is_bill_reminder = 1 THEN 'UPCOMING' ELSE reminder_status END
        WHERE recurring_id = :recurringId
          AND user_id = :userId`,
      {
        nextExecutionDate,
        isActive: shouldDeactivate ? 0 : 1,
        recurringId: rule.recurringId,
        userId: rule.userId,
      }
    );

    return { executionId, transactionId };
  });
}

async function listExecutionsForUser(userId, limit = 30) {
  const result = await execute(
    `SELECT
        e.execution_id,
        e.recurring_id,
        r.description,
        r.transaction_type,
        r.amount,
        r.currency,
        e.transaction_id,
        e.scheduled_date,
        e.executed_at
       FROM RECURRING_EXECUTIONS e
       JOIN RECURRING_TRANSACTIONS r ON e.recurring_id = r.recurring_id
      WHERE e.user_id = :userId
      ORDER BY e.executed_at DESC
      FETCH NEXT :limit ROWS ONLY`,
    { userId, limit }
  );
  return result.rows.map((r) => ({
    executionId: r.EXECUTION_ID,
    recurringId: r.RECURRING_ID,
    description: r.DESCRIPTION,
    transactionType: r.TRANSACTION_TYPE,
    amount: Number(r.AMOUNT),
    currency: r.CURRENCY,
    transactionId: r.TRANSACTION_ID,
    scheduledDate: r.SCHEDULED_DATE,
    executedAt: r.EXECUTED_AT,
  }));
}

module.exports = {
  findAllByUser,
  findByIdAndUser,
  create,
  updateOwned,
  setActiveState,
  updateReminderStatus,
  removeOwned,
  findAllDueActiveRules,
  executeScheduledOccurrenceAtomic,
  listExecutionsForUser,
};
