import api from './api';

export async function fetchSpendingAnalysis(params = {}) {
  const res = await api.get('/intelligence/analysis', { params });
  return res.data.data;
}

export async function fetchRecommendations(params = {}) {
  const res = await api.get('/intelligence/recommendations', { params });
  return res.data.data;
}
