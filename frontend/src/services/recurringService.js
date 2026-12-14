import api from './api';

export async function fetchRecurringRules(params = {}) {
  const res = await api.get('/recurring-transactions', { params });
  return res.data.data;
}

export async function fetchBillReminders() {
  const res = await api.get('/recurring-transactions/reminders');
  return res.data.data;
}

export async function createRecurringRule(payload) {
  const res = await api.post('/recurring-transactions', payload);
  return res.data.data;
}

export async function updateRecurringRule(id, payload) {
  const res = await api.put(`/recurring-transactions/${id}`, payload);
  return res.data.data;
}

export async function pauseRecurringRule(id) {
  const res = await api.post(`/recurring-transactions/${id}/pause`);
  return res.data.data;
}

export async function resumeRecurringRule(id) {
  const res = await api.post(`/recurring-transactions/${id}/resume`);
  return res.data.data;
}

export async function executeRecurringRule(id) {
  const res = await api.post(`/recurring-transactions/${id}/execute`);
  return res.data.data;
}

export async function updateReminderStatus(id, reminderStatus) {
  const res = await api.put(`/recurring-transactions/${id}/reminder-status`, { reminderStatus });
  return res.data.data;
}

export async function deleteRecurringRule(id) {
  const res = await api.delete(`/recurring-transactions/${id}`);
  return res.data.data;
}
