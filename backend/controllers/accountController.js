const asyncHandler = require('../utils/asyncHandler');
const accountService = require('../services/accountService');

const listAccounts = asyncHandler(async (req, res) => {
  const accounts = await accountService.listAccounts(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data: accounts,
  });
});

const createAccount = asyncHandler(async (req, res) => {
  const created = await accountService.createAccount(req.user.userId, req.body);
  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: created,
  });
});

const updateAccount = asyncHandler(async (req, res) => {
  const updated = await accountService.updateAccount(req.user.userId, req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Account updated successfully.',
    data: updated,
  });
});

const deleteAccount = asyncHandler(async (req, res) => {
  const result = await accountService.deleteAccount(req.user.userId, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Account deleted successfully.',
    data: result,
  });
});

module.exports = {
  listAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
};
