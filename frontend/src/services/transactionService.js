import api from './api';

export async function fetchTransactions(params = {}) {
  const res = await api.get('/transactions', { params });
  return res.data;
}

export async function createTransaction(payload) {
  const res = await api.post('/transactions', payload);
  return res.data.data;
}

export async function updateTransaction(id, payload) {
  const res = await api.put(`/transactions/${id}`, payload);
  return res.data.data;
}

export async function deleteTransaction(id) {
  const res = await api.delete(`/transactions/${id}`);
  return res.data.data;
}

export async function fetchIncome(params = {}) {
  const res = await api.get('/income', { params });
  return res.data;
}

export async function createIncome(payload) {
  const res = await api.post('/income', payload);
  return res.data.data;
}

export async function fetchIncomeSummary(params = {}) {
  const res = await api.get('/income/summary', { params });
  return res.data.data;
}

export async function fetchExpenses(params = {}) {
  const res = await api.get('/expenses', { params });
  return res.data;
}

export async function createExpense(payload) {
  const res = await api.post('/expenses', payload);
  return res.data.data;
}

export async function fetchExpenseSummary(params = {}) {
  const res = await api.get('/expenses/summary', { params });
  return res.data.data;
}
