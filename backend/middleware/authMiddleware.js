const jwt = require('jsonwebtoken');
const { config } = require('../config/env');
const ApiError = require('../utils/ApiError');

function parseCookieToken(cookieHeader = '', cookieName = 'pet_auth_cookie') {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === cookieName) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

function authenticateToken(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const cookieToken = parseCookieToken(req.headers.cookie);
  const token = cookieToken || bearerToken;

  if (!token) {
    return next(new ApiError(401, 'Authentication required. Please sign in.'));
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    if (!decoded || !decoded.userId) {
      return next(new ApiError(401, 'Invalid authentication token payload.'));
    }
    req.user = {
      userId: Number(decoded.userId),
      email: decoded.email,
      fullName: decoded.fullName,
    };
    return next();
  } catch (_err) {
    return next(new ApiError(401, 'Your session has expired. Please sign in again.'));
  }
}

module.exports = {
  authenticateToken,
  parseCookieToken,
};
