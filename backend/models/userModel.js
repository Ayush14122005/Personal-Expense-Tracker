const { execute, oracledb } = require('../config/db');

function mapUser(row) {
  if (!row) return null;
  return {
    userId: row.USER_ID,
    fullName: row.FULL_NAME,
    email: row.EMAIL,
    passwordHash: row.PASSWORD_HASH,
    createdAt: row.CREATED_AT,
    updatedAt: row.UPDATED_AT,
  };
}

async function findByEmail(email) {
  const result = await execute(
    `SELECT user_id, full_name, email, password_hash, created_at, updated_at
       FROM USERS
      WHERE LOWER(email) = LOWER(:email)`,
    { email }
  );
  return mapUser(result.rows[0]);
}

async function findById(userId) {
  const result = await execute(
    `SELECT user_id, full_name, email, created_at, updated_at
       FROM USERS
      WHERE user_id = :userId`,
    { userId }
  );
  return mapUser(result.rows[0]);
}

async function createUser({ fullName, email, passwordHash }, connection = null) {
  const sql = `
    INSERT INTO USERS (full_name, email, password_hash)
    VALUES (:fullName, :email, :passwordHash)
    RETURNING user_id INTO :userId
  `;
  const binds = {
    fullName,
    email,
    passwordHash,
    userId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
  };

  const result = connection
    ? await connection.execute(sql, binds, { autoCommit: false })
    : await execute(sql, binds, { autoCommit: true });

  const newUserId = result.outBinds.userId[0];
  return {
    userId: newUserId,
    fullName,
    email,
  };
}

module.exports = {
  findByEmail,
  findById,
  createUser,
};
