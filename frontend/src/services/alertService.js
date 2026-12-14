import api from './api';

export async function fetchAlerts(params = {}) {
  const res = await api.get('/alerts', { params });
  return res.data.data;
}

export async function fetchAlertHistory(params = {}) {
  const res = await api.get('/alerts/history', { params });
  return res.data.data;
}

export async function markAlertRead(id) {
  const res = await api.put(`/alerts/${id}/read`);
  return res.data.data;
}

export async function markAllAlertsRead() {
  const res = await api.put('/alerts/read-all');
  return res.data.data;
}
