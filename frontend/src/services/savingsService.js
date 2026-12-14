import api from './api';

export async function fetchSavingsSummary(params = {}) {
  const res = await api.get('/savings/summary', { params });
  return res.data.data;
}

export async function fetchSavingsHistory(params = {}) {
  const res = await api.get('/savings/history', { params });
  return res.data.data;
}

export async function saveSavingsTarget(payload) {
  const res = await api.put('/savings/target', payload);
  return res.data.data;
}
