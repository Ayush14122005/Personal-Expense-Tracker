import api from './api';

export async function fetchCategories(params = {}) {
  const query = typeof params === 'string' ? { type: params } : params;
  const res = await api.get('/categories', { params: query });
  return res.data.data;
}

export async function createCategory(payload) {
  const res = await api.post('/categories', payload);
  return res.data.data;
}

export async function updateCategory(id, payload) {
  const res = await api.put(`/categories/${id}`, payload);
  return res.data.data;
}

export async function deleteCategory(id) {
  const res = await api.delete(`/categories/${id}`);
  return res.data.data;
}
