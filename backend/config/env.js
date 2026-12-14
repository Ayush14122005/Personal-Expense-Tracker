const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const rawJwtSecret = process.env.JWT_SECRET || '';
const DEV_FALLBACK_SECRET = 'dev_only_temporary_secret_change_in_env_32chars';

if (nodeEnv === 'production') {
  if (!rawJwtSecret || rawJwtSecret.length < 32) {
    throw new Error(
      'SECURITY ERROR: JWT_SECRET must be set to a strong random string (>= 32 chars) in production.'
    );
  }
} else if (!rawJwtSecret && nodeEnv !== 'test') {
  console.warn(
    '[Security] JWT_SECRET not set in .env; using temporary development fallback. Configure JWT_SECRET before deployment.'
  );
}

const config = {
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  dbMode: (process.env.DB_MODE || 'auto').toLowerCase(),
  sqlitePath: process.env.SQLITE_DB_PATH || '',
  jwt: {
    secret: rawJwtSecret || DEV_FALLBACK_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  oracle: {
    user: process.env.ORACLE_USER || '',
    password: process.env.ORACLE_PASSWORD || '',
    connectString: process.env.ORACLE_CONNECT_STRING || '',
    poolMin: Number(process.env.ORACLE_POOL_MIN) || 1,
    poolMax: Number(process.env.ORACLE_POOL_MAX) || 10,
    poolIncrement: Number(process.env.ORACLE_POOL_INCREMENT) || 1,
    libDir: process.env.ORACLE_CLIENT_LIB_DIR || '',
  },
};

const PLACEHOLDER_VALUES = new Set([
  '',
  'your_secure_oracle_password',
  'your_password',
  'changeme',
]);

function isOracleConfigured() {
  return Boolean(
    config.oracle.user &&
      config.oracle.password &&
      config.oracle.connectString &&
      !PLACEHOLDER_VALUES.has(config.oracle.password)
  );
}

function getActiveDbMode() {
  if (config.dbMode === 'oracle') return 'oracle';
  if (config.dbMode === 'sqlite') return 'sqlite';
  return isOracleConfigured() ? 'oracle' : 'sqlite';
}

module.exports = {
  config,
  isOracleConfigured,
  getActiveDbMode,
};
