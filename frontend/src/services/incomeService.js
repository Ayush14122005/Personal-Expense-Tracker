import api from './api';

export async function fetchIncome(params = {}) {
  const res = await api.get('/income', { params });
  return res.data;
}

export async function createIncome(payload) {
  const res = await api.post('/income', payload);
  return res.data.data;
}

export async function updateIncome(id, payload) {
  const res = await api.put(`/transactions/${id}`, { ...payload, transactionType: 'INCOME' });
  return res.data.data;
}

export async function deleteIncome(id) {
  const res = await api.delete(`/transactions/${id}`);
  return res.data.data;
}

export async function fetchIncomeSummary(params = {}) {
  const res = await api.get('/income/summary', { params });
  return res.data.data;
}
