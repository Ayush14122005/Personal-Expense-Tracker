const ApiError = require('../utils/ApiError');

function mapOracleError(err) {
  const msg = String(err.message || '');

  if (err.code === 'ORACLE_NOT_CONFIGURED') {
    return new ApiError(
      503,
      'Oracle database is not configured. Please set ORACLE_USER, ORACLE_PASSWORD, and ORACLE_CONNECT_STRING in .env.'
    );
  }

  if (
    err.errorNum === 12541 ||
    err.errorNum === 12514 ||
    err.errorNum === 12154 ||
    msg.includes('NJS-500') ||
    msg.includes('NJS-511') ||
    msg.includes('ECONNREFUSED')
  ) {
    return new ApiError(
      503,
      'Unable to connect to the Oracle SQL database. Verify the database listener and .env connection settings.'
    );
  }

  if (err.errorNum === 1 || msg.includes('ORA-00001')) {
    return new ApiError(409, 'A duplicate record already exists for the specified values.');
  }

  if (err.errorNum === 2291 || msg.includes('ORA-02291')) {
    return new ApiError(400, 'Referenced category, account, or user does not exist.');
  }

  if (err.errorNum === 2292 || msg.includes('ORA-02292')) {
    return new ApiError(
      409,
      'Cannot delete this record because it is currently referenced by existing transactions.'
    );
  }

  if (err.errorNum === 2290 || msg.includes('ORA-02290')) {
    return new ApiError(400, 'Data failed database validation constraints.');
  }

  if (err.errorNum >= 20001 && err.errorNum <= 20099) {
    const cleanMsg = msg.split('\n')[0].replace(/^ORA-\d+:\s*/, '');
    return new ApiError(400, cleanMsg);
  }

  return null;
}

function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, _next) {
  const mapped = err instanceof ApiError ? err : mapOracleError(err);

  const statusCode = mapped ? mapped.statusCode : err.statusCode || 500;
  const message = mapped
    ? mapped.message
    : err.statusCode && err.statusCode < 500
    ? err.message
    : 'An unexpected internal server error occurred.';

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[API Error]', err);
  }

  const payload = {
    success: false,
    message,
  };

  if (mapped && mapped.details) {
    payload.details = mapped.details;
  }

  if (process.env.NODE_ENV === 'development' && statusCode >= 500) {
    payload.debug = err.message;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler,
  mapOracleError,
};
