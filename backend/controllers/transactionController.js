const asyncHandler = require('../utils/asyncHandler');
const transactionService = require('../services/transactionService');

const listTransactions = asyncHandler(async (req, res) => {
  const result = await transactionService.listTransactions(req.user.userId, req.query);
  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
});

const getTransaction = asyncHandler(async (req, res) => {
  const item = await transactionService.getTransactionById(req.user.userId, req.params.id);
  res.status(200).json({
    success: true,
    data: item,
  });
});

const createTransaction = asyncHandler(async (req, res) => {
  const created = await transactionService.createTransaction(req.user.userId, req.body);
  res.status(201).json({
    success: true,
    message: 'Transaction created successfully.',
    data: created,
  });
});

const updateTransaction = asyncHandler(async (req, res) => {
  const updated = await transactionService.updateTransaction(
    req.user.userId,
    req.params.id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: 'Transaction updated successfully.',
    data: updated,
  });
});

const deleteTransaction = asyncHandler(async (req, res) => {
  const result = await transactionService.deleteTransaction(req.user.userId, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Transaction deleted successfully.',
    data: result,
  });
});

const listIncome = asyncHandler(async (req, res) => {
  const result = await transactionService.listTransactions(req.user.userId, req.query, 'INCOME');
  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
});

const createIncome = asyncHandler(async (req, res) => {
  const created = await transactionService.createTransaction(req.user.userId, req.body, 'INCOME');
  res.status(201).json({
    success: true,
    message: 'Income transaction recorded successfully.',
    data: created,
  });
});

const listExpenses = asyncHandler(async (req, res) => {
  const result = await transactionService.listTransactions(req.user.userId, req.query, 'EXPENSE');
  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
});

const createExpense = asyncHandler(async (req, res) => {
  const created = await transactionService.createTransaction(req.user.userId, req.body, 'EXPENSE');
  res.status(201).json({
    success: true,
    message: 'Expense transaction recorded successfully.',
    data: created,
  });
});

module.exports = {
  listTransactions,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  listIncome,
  createIncome,
  listExpenses,
  createExpense,
};
