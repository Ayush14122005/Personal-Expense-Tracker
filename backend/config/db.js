const oracledb = require('oracledb');
const { config, isOracleConfigured, getActiveDbMode } = require('./env');
const {
  DEFAULT_DB_PATH,
  initSqliteDb,
  executeSqlite,
  withSqliteTransaction,
  closeSqliteDb,
} = require('./sqliteDb');

// Return rows as plain JS objects keyed by uppercase Oracle column names
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.autoCommit = false;

let pool = null;
let thickInitialized = false;

async function initPool() {
  if (getActiveDbMode() === 'sqlite') {
    const targetPath = config.sqlitePath || DEFAULT_DB_PATH;
    initSqliteDb(targetPath);
    return { mode: 'sqlite', path: targetPath };
  }

  if (pool) {
    return pool;
  }

  if (!isOracleConfigured()) {
    const err = new Error(
      'Oracle database credentials are not configured. Set ORACLE_USER, ORACLE_PASSWORD, and ORACLE_CONNECT_STRING in .env.'
    );
    err.code = 'ORACLE_NOT_CONFIGURED';
    throw err;
  }

  if (config.oracle.libDir && !thickInitialized) {
    oracledb.initOracleClient({ libDir: config.oracle.libDir });
    thickInitialized = true;
  }

  pool = await oracledb.createPool({
    user: config.oracle.user,
    password: config.oracle.password,
    connectString: config.oracle.connectString,
    poolMin: config.oracle.poolMin,
    poolMax: config.oracle.poolMax,
    poolIncrement: config.oracle.poolIncrement,
  });

  return pool;
}

async function getConnection() {
  if (getActiveDbMode() === 'sqlite') {
    initPool();
    return {
      execute: executeSqlite,
      commit: async () => {},
      rollback: async () => {},
      close: async () => {},
    };
  }
  const activePool = await initPool();
  return activePool.getConnection();
}

async function execute(sql, binds = {}, options = {}) {
  if (getActiveDbMode() === 'sqlite') {
    await initPool();
    return executeSqlite(sql, binds);
  }
  const connection = await getConnection();
  try {
    const execOptions = {
      autoCommit: options.autoCommit !== undefined ? options.autoCommit : true,
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      ...options,
    };
    return await connection.execute(sql, binds, execOptions);
  } finally {
    await connection.close();
  }
}

async function withTransaction(callback) {
  if (getActiveDbMode() === 'sqlite') {
    await initPool();
    return withSqliteTransaction(callback);
  }
  const connection = await getConnection();
  try {
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    try {
      await connection.rollback();
    } catch (_rollbackErr) {
      // Ignore rollback errors when connection is already closed
    }
    throw err;
  } finally {
    await connection.close();
  }
}

async function pingDatabase() {
  if (getActiveDbMode() === 'sqlite') {
    try {
      await initPool();
      await executeSqlite('SELECT 1 AS OK FROM DUAL');
      return {
        connected: true,
        configured: true,
        mode: 'sqlite',
        oracleConfigured: isOracleConfigured(),
        message: 'Connected to Local SQLite (Oracle-compatible mode)',
      };
    } catch (err) {
      return {
        connected: false,
        configured: true,
        mode: 'sqlite',
        oracleConfigured: isOracleConfigured(),
        message: err.message,
      };
    }
  }

  if (!isOracleConfigured()) {
    return {
      connected: false,
      configured: false,
      mode: 'oracle',
      oracleConfigured: false,
      message: 'Oracle credentials missing in .env',
    };
  }
  let connection;
  try {
    connection = await getConnection();
    await connection.execute('SELECT 1 AS OK FROM DUAL');
    return {
      connected: true,
      configured: true,
      mode: 'oracle',
      oracleConfigured: true,
      message: 'Connected to Oracle SQL database',
    };
  } catch (err) {
    return {
      connected: false,
      configured: true,
      mode: 'oracle',
      oracleConfigured: true,
      message: err.message,
    };
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (_e) {
        // ignore close errors
      }
    }
  }
}

async function closePool() {
  closeSqliteDb();
  if (pool) {
    await pool.close(5);
    pool = null;
  }
}

module.exports = {
  oracledb,
  initPool,
  getConnection,
  execute,
  withTransaction,
  pingDatabase,
  closePool,
};
