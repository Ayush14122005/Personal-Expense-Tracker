import api from './api';

export async function fetchAccounts(params = {}) {
  const res = await api.get('/accounts', { params });
  return res.data.data;
}

export async function createAccount(payload) {
  const res = await api.post('/accounts', payload);
  return res.data.data;
}

export async function updateAccount(id, payload) {
  const res = await api.put(`/accounts/${id}`, payload);
  return res.data.data;
}

export async function deleteAccount(id) {
  const res = await api.delete(`/accounts/${id}`);
  return res.data.data;
}
