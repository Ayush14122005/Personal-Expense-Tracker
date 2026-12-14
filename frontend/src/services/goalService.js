import api from './api';

export async function fetchGoals() {
  const res = await api.get('/goals');
  return res.data.data;
}

export async function createGoal(payload) {
  const res = await api.post('/goals', payload);
  return res.data.data;
}

export async function updateGoal(id, payload) {
  const res = await api.put(`/goals/${id}`, payload);
  return res.data.data;
}

export async function deleteGoal(id) {
  const res = await api.delete(`/goals/${id}`);
  return res.data.data;
}

export async function fetchGoalContributions(goalId) {
  const res = await api.get(`/goals/${goalId}/contributions`);
  return res.data.data;
}

export async function addGoalContribution(goalId, payload) {
  const res = await api.post(`/goals/${goalId}/contributions`, payload);
  return res.data.data;
}

export async function updateGoalContribution(goalId, contributionId, payload) {
  const res = await api.put(`/goals/${goalId}/contributions/${contributionId}`, payload);
  return res.data.data;
}
