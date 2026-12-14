import api from './api';

export async function fetchExpenses(params = {}) {
  const res = await api.get('/expenses', { params });
  return res.data;
}

export async function createExpense(payload) {
  const res = await api.post('/expenses', payload);
  return res.data.data;
}

export async function updateExpense(id, payload) {
  const res = await api.put(`/transactions/${id}`, { ...payload, transactionType: 'EXPENSE' });
  return res.data.data;
}

export async function deleteExpense(id) {
  const res = await api.delete(`/transactions/${id}`);
  return res.data.data;
}

export async function fetchExpenseSummary(params = {}) {
  const res = await api.get('/expenses/summary', { params });
  return res.data.data;
}
