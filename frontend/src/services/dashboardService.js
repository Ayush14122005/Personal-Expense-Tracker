import api from './api';

export async function fetchDashboardSummary(params = {}) {
  const res = await api.get('/summary', { params });
  return res.data.data;
}

export async function fetchRecentTransactions(limit = 6) {
  const res = await api.get('/transactions', {
    params: { page: 1, limit, sortBy: 'date', sortOrder: 'desc' },
  });
  return res.data.data;
}

export async function fetchMonthlyOverview(params = {}) {
  const res = await api.get('/summary/monthly', { params });
  return res.data.data;
}

export async function fetchCategoryAnalytics(params = {}) {
  const res = await api.get('/summary/category', { params });
  return res.data.data;
}

export async function fetchAccountAnalytics(params = {}) {
  const res = await api.get('/summary/account', { params });
  return res.data.data;
}

export async function fetchDailyAnalytics(params = {}) {
  const res = await api.get('/summary/daily', { params });
  return res.data.data;
}
