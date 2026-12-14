import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  createRecurringRule,
  fetchBillReminders,
  updateReminderStatus,
} from '../services/recurringService';
import { fetchCategories } from '../services/categoryService';
import { fetchAccounts } from '../services/accountService';
import PageHeader from '../components/PageHeader';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import ReminderCard from '../components/ReminderCard';
import RecurringTransactionForm from '../components/RecurringTransactionForm';

export default function BillRemindersPage() {
  const { addToast } = useToast();
  const [reminders, setReminders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rem, cats, accs] = await Promise.all([
        fetchBillReminders(),
        fetchCategories(),
        fetchAccounts(),
      ]);
      setReminders(rem || []);
      setCategories(cats || []);
      setAccounts(accs || []);
    } catch (err) {
      setError(err.message || 'Failed to load bill reminders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (reminder, status) => {
    try {
      await updateReminderStatus(reminder.recurringId, status);
      addToast(`Reminder marked as ${status.toLowerCase()}.`, 'success');
      await loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleCreateReminder = async (payload) => {
    await createRecurringRule({ ...payload, isBillReminder: true });
    addToast('Bill reminder created.', 'success');
    await loadData();
  };

  return (
    <div>
      <PageHeader
        title="Bill Reminders"
        subtitle="Track upcoming and overdue recurring bills and mark them paid or dismissed."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
            <Plus size={18} /> Add Bill Reminder
          </button>
        }
      />

      <ErrorState message={error} onRetry={loadData} onDismiss={() => setError('')} />

      <div className="card">
        {loading ? (
          <LoadingSkeleton rows={4} columns={3} />
        ) : reminders.length === 0 ? (
          <EmptyState
            title="No bill reminders yet"
            description="Add a recurring bill reminder (e.g., Rent, Electricity, Internet) to monitor due dates."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
                <Plus size={16} /> Add First Bill Reminder
              </button>
            }
          />
        ) : (
          <div className="cards-grid">
            {reminders.map((r) => (
              <ReminderCard
                key={r.recurringId}
                reminder={r}
                onMarkPaid={(item) => handleStatusChange(item, 'PAID')}
                onDismiss={(item) => handleStatusChange(item, 'DISMISSED')}
              />
            ))}
          </div>
        )}
      </div>

      <RecurringTransactionForm
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleCreateReminder}
        categories={categories}
        accounts={accounts}
        defaultBillReminder
      />
    </div>
  );
}
