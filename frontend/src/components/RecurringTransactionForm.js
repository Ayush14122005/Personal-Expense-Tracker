import React, { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import ErrorState from './ErrorState';
import CategorySelect from './CategorySelect';
import AccountSelect from './AccountSelect';
import CurrencySelect from './CurrencySelect';

export default function RecurringTransactionForm({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  categories = [],
  accounts = [],
  defaultBillReminder = false,
}) {
  const isEdit = Boolean(initialData);
  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    transactionType: 'EXPENSE',
    description: '',
    amount: '',
    currency: 'INR',
    categoryId: '',
    accountId: '',
    frequency: 'MONTHLY',
    startDate: today,
    endDate: '',
    nextExecutionDate: today,
    isBillReminder: defaultBillReminder,
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.categoryType === form.transactionType),
    [categories, form.transactionType]
  );

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialData) {
      setForm({
        transactionType: initialData.transactionType,
        description: initialData.description || '',
        amount: String(initialData.amount ?? ''),
        currency: initialData.currency || 'INR',
        categoryId: String(initialData.categoryId ?? ''),
        accountId: String(initialData.accountId ?? ''),
        frequency: initialData.frequency || 'MONTHLY',
        startDate: initialData.startDate ? new Date(initialData.startDate).toISOString().slice(0, 10) : today,
        endDate: initialData.endDate ? new Date(initialData.endDate).toISOString().slice(0, 10) : '',
        nextExecutionDate: initialData.nextExecutionDate
          ? new Date(initialData.nextExecutionDate).toISOString().slice(0, 10)
          : today,
        isBillReminder: Boolean(initialData.isBillReminder),
        notes: initialData.notes || '',
      });
    } else {
      const matchingCats = categories.filter((c) => c.categoryType === 'EXPENSE');
      setForm({
        transactionType: 'EXPENSE',
        description: '',
        amount: '',
        currency: accounts[0]?.currency || 'INR',
        categoryId: matchingCats[0] ? String(matchingCats[0].categoryId) : '',
        accountId: accounts[0] ? String(accounts[0].accountId) : '',
        frequency: 'MONTHLY',
        startDate: today,
        endDate: '',
        nextExecutionDate: today,
        isBillReminder: defaultBillReminder,
        notes: '',
      });
    }
  }, [isOpen, initialData, categories, accounts, defaultBillReminder, today]);

  const handleTypeChange = (nextType) => {
    const matching = categories.filter((c) => c.categoryType === nextType);
    setForm((p) => ({
      ...p,
      transactionType: nextType,
      categoryId: matching[0] ? String(matching[0].categoryId) : '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    const amt = Number(form.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    if (!form.description.trim()) {
      setError('Description is required.');
      return;
    }
    if (!form.categoryId || !form.accountId) {
      setError('Category and Account are required.');
      return;
    }
    if (form.endDate && form.endDate < form.startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        transactionType: form.transactionType,
        description: form.description.trim(),
        amount: Math.round(amt * 100) / 100,
        currency: form.currency,
        categoryId: Number(form.categoryId),
        accountId: Number(form.accountId),
        frequency: form.frequency,
        startDate: form.startDate,
        endDate: form.endDate || null,
        nextExecutionDate: form.nextExecutionDate || form.startDate,
        isBillReminder: form.isBillReminder,
        notes: form.notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save recurring rule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={isEdit ? 'Edit Recurring Rule' : 'Add Recurring Transaction / Bill'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="rec-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Rule'}
          </button>
        </>
      }
    >
      <ErrorState message={error} onDismiss={() => setError('')} />
      <form id="rec-form" onSubmit={handleSubmit} className="form-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="r-type">Type *</label>
          <select
            id="r-type"
            className="form-control"
            value={form.transactionType}
            onChange={(e) => handleTypeChange(e.target.value)}
          >
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="r-freq">Frequency *</label>
          <select
            id="r-freq"
            className="form-control"
            value={form.frequency}
            onChange={(e) => setForm({ ...form, frequency: e.target.value })}
          >
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
            <option value="YEARLY">Yearly</option>
          </select>
        </div>

        <div className="form-group full-width">
          <label className="form-label" htmlFor="r-desc">Description *</label>
          <input
            id="r-desc"
            type="text"
            className="form-control"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="e.g., Apartment Rent, Monthly Salary, Internet Bill"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="r-amt">Amount *</label>
          <input
            id="r-amt"
            type="number"
            min="0.01"
            step="0.01"
            className="form-control"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="r-curr">Currency *</label>
          <CurrencySelect
            id="r-curr"
            value={form.currency}
            onChange={(val) => setForm({ ...form, currency: val })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="r-cat">Category *</label>
          <CategorySelect
            id="r-cat"
            categories={filteredCategories}
            value={form.categoryId}
            onChange={(val) => setForm({ ...form, categoryId: val })}
            includeAllOption={false}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="r-acc">Account *</label>
          <AccountSelect
            id="r-acc"
            accounts={accounts}
            value={form.accountId}
            onChange={(val) => setForm({ ...form, accountId: val })}
            includeAllOption={false}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="r-start">Start Date *</label>
          <input
            id="r-start"
            type="date"
            className="form-control"
            value={form.startDate}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                startDate: e.target.value,
                nextExecutionDate: isEdit ? p.nextExecutionDate : e.target.value,
              }))
            }
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="r-end">End Date (Optional)</label>
          <input
            id="r-end"
            type="date"
            className="form-control"
            value={form.endDate}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
          />
        </div>

        <div className="form-group full-width">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
            <input
              type="checkbox"
              checked={form.isBillReminder}
              onChange={(e) => setForm({ ...form, isBillReminder: e.target.checked })}
            />
            <span>Track as a Bill Reminder (shows due status &amp; quick Pay action)</span>
          </label>
        </div>

        <div className="form-group full-width">
          <label className="form-label" htmlFor="r-notes">Notes</label>
          <input
            id="r-notes"
            type="text"
            className="form-control"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
      </form>
    </Modal>
  );
}
