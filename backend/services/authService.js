const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { config } = require('../config/env');
const { withTransaction } = require('../config/db');
const userModel = require('../models/userModel');
const accountModel = require('../models/accountModel');
const ApiError = require('../utils/ApiError');
const { parseEmail, parseNonEmptyString } = require('../utils/validators');

function signToken(user, rememberMe = false) {
  const expiresIn = rememberMe ? '30d' : config.jwt.expiresIn || '7d';
  const token = jwt.sign(
    {
      userId: user.userId,
      email: user.email,
      fullName: user.fullName,
    },
    config.jwt.secret,
    { expiresIn }
  );
  const maxAgeMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  return { token, maxAgeMs };
}

async function registerUser({ fullName, email, password }) {
  const cleanName = parseNonEmptyString(fullName, 'fullName', 120);
  const cleanEmail = parseEmail(email);
  const rawPassword = String(password || '');

  if (rawPassword.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters long.');
  }

  const existing = await userModel.findByEmail(cleanEmail);
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(rawPassword, 10);

  const createdUser = await withTransaction(async (connection) => {
    const user = await userModel.createUser(
      { fullName: cleanName, email: cleanEmail, passwordHash },
      connection
    );
    await accountModel.create(
      {
        userId: user.userId,
        accountName: 'Bank Account',
        accountType: 'Bank Account',
        currency: 'INR',
        openingBalance: 0,
        description: 'Primary bank account',
      },
      connection
    );
    await accountModel.create(
      {
        userId: user.userId,
        accountName: 'Cash',
        accountType: 'Cash',
        currency: 'INR',
        openingBalance: 0,
        description: 'Cash wallet',
      },
      connection
    );
    return user;
  });

  const { token, maxAgeMs } = signToken(createdUser, false);
  return {
    user: createdUser,
    token,
    maxAgeMs,
  };
}

async function loginUser({ email, password, rememberMe = false }) {
  const cleanEmail = parseEmail(email);
  const rawPassword = String(password || '');
  if (!rawPassword) {
    throw new ApiError(400, 'Password is required.');
  }

  const user = await userModel.findByEmail(cleanEmail);
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const valid = await bcrypt.compare(rawPassword, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const safeUser = {
    userId: user.userId,
    fullName: user.fullName,
    email: user.email,
  };
  const { token, maxAgeMs } = signToken(safeUser, Boolean(rememberMe));
  return {
    user: safeUser,
    token,
    maxAgeMs,
  };
}

async function getCurrentUser(userId) {
  const user = await userModel.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User account not found.');
  }
  return user;
}

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
};
