const { execute, oracledb, withTransaction } = require('../config/db');

function computeGoalMetrics(row) {
  if (!row) return null;
  const targetAmount = Number(row.TARGET_AMOUNT || 0);
  const currentSavedAmount = Number(row.CURRENT_SAVED_AMOUNT || 0);
  const remainingAmount = Number((targetAmount - currentSavedAmount).toFixed(2));
  const progressPct =
    targetAmount > 0 ? Number(((currentSavedAmount / targetAmount) * 100).toFixed(2)) : 0;

  let estimatedStatus = 'In Progress';
  if (currentSavedAmount >= targetAmount && targetAmount > 0) {
    estimatedStatus = 'Completed';
  } else if (row.GOAL_STATUS === 'PAUSED') {
    estimatedStatus = 'Paused';
  } else if (row.TARGET_DATE) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDate = new Date(row.TARGET_DATE);
    if (targetDate < today) {
      estimatedStatus = 'Target Date Passed';
    } else {
      const daysLeft = Math.max(1, Math.ceil((targetDate - today) / (1000 * 60 * 60 * 24)));
      const monthsLeft = Math.max(1, daysLeft / 30.4375);
      const requiredPerMonth = remainingAmount / monthsLeft;
      estimatedStatus = `Needs ~${requiredPerMonth.toFixed(0)} ${row.CURRENCY}/mo`;
    }
  }

  return {
    goalId: row.GOAL_ID,
    userId: row.USER_ID,
    goalName: row.GOAL_NAME,
    targetAmount,
    currentSavedAmount,
    remainingAmount,
    progressPct,
    targetDate: row.TARGET_DATE,
    currency: row.CURRENCY,
    goalDescription: row.GOAL_DESCRIPTION || '',
    goalStatus: row.GOAL_STATUS,
    estimatedStatus,
    contributionCount: Number(row.CONTRIBUTION_COUNT || 0),
    createdAt: row.CREATED_AT,
    updatedAt: row.UPDATED_AT,
  };
}

function mapContribution(row) {
  if (!row) return null;
  return {
    contributionId: row.CONTRIBUTION_ID,
    goalId: row.GOAL_ID,
    userId: row.USER_ID,
    amount: Number(row.AMOUNT),
    contributionDate: row.CONTRIBUTION_DATE,
    notes: row.NOTES || '',
    createdAt: row.CREATED_AT,
  };
}

async function findAllByUser(userId) {
  const result = await execute(
    `SELECT
        g.goal_id,
        g.user_id,
        g.goal_name,
        g.target_amount,
        g.current_saved_amount,
        g.target_date,
        g.currency,
        g.goal_description,
        g.goal_status,
        g.created_at,
        g.updated_at,
        COUNT(c.contribution_id) AS contribution_count
      FROM FINANCIAL_GOALS g
      LEFT JOIN GOAL_CONTRIBUTIONS c ON c.goal_id = g.goal_id
     WHERE g.user_id = :userId
     GROUP BY g.goal_id, g.user_id, g.goal_name, g.target_amount, g.current_saved_amount,
              g.target_date, g.currency, g.goal_description, g.goal_status, g.created_at, g.updated_at
     ORDER BY CASE WHEN g.goal_status = 'ACTIVE' THEN 0 ELSE 1 END, g.created_at DESC`,
    { userId }
  );
  return result.rows.map(computeGoalMetrics);
}

async function findByIdAndUser(goalId, userId) {
  const result = await execute(
    `SELECT
        g.goal_id,
        g.user_id,
        g.goal_name,
        g.target_amount,
        g.current_saved_amount,
        g.target_date,
        g.currency,
        g.goal_description,
        g.goal_status,
        g.created_at,
        g.updated_at,
        (SELECT COUNT(*) FROM GOAL_CONTRIBUTIONS c WHERE c.goal_id = g.goal_id) AS contribution_count
      FROM FINANCIAL_GOALS g
     WHERE g.goal_id = :goalId
       AND g.user_id = :userId`,
    { goalId, userId }
  );
  return computeGoalMetrics(result.rows[0]);
}

async function create({
  userId,
  goalName,
  targetAmount,
  targetDate,
  currency,
  goalDescription,
}) {
  const result = await execute(
    `INSERT INTO FINANCIAL_GOALS (
        user_id, goal_name, target_amount, current_saved_amount,
        target_date, currency, goal_description, goal_status
     ) VALUES (
        :userId, :goalName, :targetAmount, 0,
        :targetDate, :currency, :goalDescription, 'ACTIVE'
     )
     RETURNING goal_id INTO :goalId`,
    {
      userId,
      goalName,
      targetAmount,
      targetDate,
      currency,
      goalDescription,
      goalId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return findByIdAndUser(result.outBinds.goalId[0], userId);
}

async function updateOwned(
  goalId,
  userId,
  { goalName, targetAmount, targetDate, currency, goalDescription, goalStatus }
) {
  const result = await execute(
    `UPDATE FINANCIAL_GOALS
        SET goal_name        = :goalName,
            target_amount    = :targetAmount,
            target_date      = :targetDate,
            currency         = :currency,
            goal_description = :goalDescription,
            goal_status      = :goalStatus
      WHERE goal_id = :goalId
        AND user_id = :userId`,
    {
      goalName,
      targetAmount,
      targetDate,
      currency,
      goalDescription,
      goalStatus,
      goalId,
      userId,
    }
  );
  if (result.rowsAffected === 0) return null;
  return findByIdAndUser(goalId, userId);
}

async function removeOwned(goalId, userId) {
  const result = await execute(
    `DELETE FROM FINANCIAL_GOALS WHERE goal_id = :goalId AND user_id = :userId`,
    { goalId, userId }
  );
  return result.rowsAffected > 0;
}

async function listContributions(goalId, userId) {
  const result = await execute(
    `SELECT contribution_id, goal_id, user_id, amount, contribution_date, notes, created_at
       FROM GOAL_CONTRIBUTIONS
      WHERE goal_id = :goalId
        AND user_id = :userId
      ORDER BY contribution_date DESC, contribution_id DESC`,
    { goalId, userId }
  );
  return result.rows.map(mapContribution);
}

async function addContributionAtomic({ goalId, userId, amount, contributionDate, notes }) {
  return withTransaction(async (conn) => {
    const insertRes = await conn.execute(
      `INSERT INTO GOAL_CONTRIBUTIONS (goal_id, user_id, amount, contribution_date, notes)
       VALUES (:goalId, :userId, :amount, :contributionDate, :notes)
       RETURNING contribution_id INTO :contributionId`,
      {
        goalId,
        userId,
        amount,
        contributionDate,
        notes,
        contributionId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );

    const sumRes = await conn.execute(
      `SELECT NVL(SUM(amount), 0) AS TOTAL_SAVED
         FROM GOAL_CONTRIBUTIONS
        WHERE goal_id = :goalId
          AND user_id = :userId`,
      { goalId, userId }
    );
    const totalSaved = Number(sumRes.rows[0]?.TOTAL_SAVED || 0);

    const goalRes = await conn.execute(
      `SELECT target_amount, goal_status FROM FINANCIAL_GOALS WHERE goal_id = :goalId AND user_id = :userId`,
      { goalId, userId }
    );
    const targetAmount = Number(goalRes.rows[0]?.TARGET_AMOUNT || 0);
    const nextStatus =
      totalSaved >= targetAmount && targetAmount > 0
        ? 'COMPLETED'
        : goalRes.rows[0]?.GOAL_STATUS === 'COMPLETED'
        ? 'ACTIVE'
        : goalRes.rows[0]?.GOAL_STATUS || 'ACTIVE';

    await conn.execute(
      `UPDATE FINANCIAL_GOALS
          SET current_saved_amount = :totalSaved,
              goal_status          = :nextStatus
        WHERE goal_id = :goalId
          AND user_id = :userId`,
      { totalSaved, nextStatus, goalId, userId }
    );

    return {
      contributionId: insertRes.outBinds.contributionId[0],
      totalSaved,
      goalStatus: nextStatus,
    };
  });
}

async function updateContributionAtomic({
  contributionId,
  goalId,
  userId,
  amount,
  contributionDate,
  notes,
}) {
  return withTransaction(async (conn) => {
    const updRes = await conn.execute(
      `UPDATE GOAL_CONTRIBUTIONS
          SET amount            = :amount,
              contribution_date = :contributionDate,
              notes             = :notes
        WHERE contribution_id = :contributionId
          AND goal_id = :goalId
          AND user_id = :userId`,
      { amount, contributionDate, notes, contributionId, goalId, userId }
    );
    if (updRes.rowsAffected === 0) return null;

    const sumRes = await conn.execute(
      `SELECT NVL(SUM(amount), 0) AS TOTAL_SAVED
         FROM GOAL_CONTRIBUTIONS
        WHERE goal_id = :goalId
          AND user_id = :userId`,
      { goalId, userId }
    );
    const totalSaved = Number(sumRes.rows[0]?.TOTAL_SAVED || 0);

    const goalRes = await conn.execute(
      `SELECT target_amount, goal_status FROM FINANCIAL_GOALS WHERE goal_id = :goalId AND user_id = :userId`,
      { goalId, userId }
    );
    const targetAmount = Number(goalRes.rows[0]?.TARGET_AMOUNT || 0);
    const nextStatus =
      totalSaved >= targetAmount && targetAmount > 0 ? 'COMPLETED' : 'ACTIVE';

    await conn.execute(
      `UPDATE FINANCIAL_GOALS
          SET current_saved_amount = :totalSaved,
              goal_status          = :nextStatus
        WHERE goal_id = :goalId
          AND user_id = :userId`,
      { totalSaved, nextStatus, goalId, userId }
    );

    return { contributionId, totalSaved, goalStatus: nextStatus };
  });
}

module.exports = {
  computeGoalMetrics,
  findAllByUser,
  findByIdAndUser,
  create,
  updateOwned,
  removeOwned,
  listContributions,
  addContributionAtomic,
  updateContributionAtomic,
};
