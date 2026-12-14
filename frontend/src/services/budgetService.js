import api from './api';

export async function fetchBudgets(params = {}) {
  const res = await api.get('/budgets', { params });
  return res.data.data;
}

export async function createBudget(payload) {
  const res = await api.post('/budgets', payload);
  return res.data.data;
}

export async function updateBudget(id, payload) {
  const res = await api.put(`/budgets/${id}`, payload);
  return res.data.data;
}

export async function deleteBudget(id) {
  const res = await api.delete(`/budgets/${id}`);
  return res.data.data;
}

export async function fetchBudgetSummary(params = {}) {
  const res = await api.get('/budgets/summary', { params });
  return res.data.data;
}

export async function fetchBudgetPerformance(params = {}) {
  const res = await api.get('/budgets/performance', { params });
  return res.data.data;
}
