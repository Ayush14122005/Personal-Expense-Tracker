const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');
const { config } = require('../config/env');

const COOKIE_NAME = 'pet_auth_cookie';

function setAuthCookie(res, token, maxAgeMs) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: maxAgeMs,
    path: '/',
  });
}

const register = asyncHandler(async (req, res) => {
  const { user, token, maxAgeMs } = await authService.registerUser(req.body);
  setAuthCookie(res, token, maxAgeMs);
  res.status(201).json({
    success: true,
    message: 'User registered successfully.',
    data: { user, token },
  });
});

const login = asyncHandler(async (req, res) => {
  const { user, token, maxAgeMs } = await authService.loginUser(req.body);
  setAuthCookie(res, token, maxAgeMs);
  res.status(200).json({
    success: true,
    message: 'Signed in successfully.',
    data: { user, token },
  });
});

const logout = asyncHandler(async (_req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    path: '/',
  });
  res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
});

const getProfile = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.userId);
  res.status(200).json({
    success: true,
    data: user,
  });
});

module.exports = {
  register,
  login,
  logout,
  getProfile,
};
