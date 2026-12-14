import React, { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import ErrorState from './ErrorState';
import CategorySelect from './CategorySelect';
import AccountSelect from './AccountSelect';
import CurrencySelect from './CurrencySelect';
import { toInputDateTimeLocal } from '../utils/formatters';

export default function TransactionForm({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  lockedType = null,
  categories = [],
  accounts = [],
}) {
  const isEdit = Boolean(initialData);

  const [form, setForm] = useState({
    transactionType: lockedType || 'EXPENSE',
    amount: '',
    transactionDate: toInputDateTimeLocal(),
    categoryId: '',
    subcategory: '',
    accountId: '',
    description: '',
    currency: 'INR',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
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
        transactionType: lockedType || initialData.transactionType,
        amount: String(initialData.amount ?? ''),
        transactionDate: toInputDateTimeLocal(initialData.transactionDate),
        categoryId: String(initialData.categoryId ?? ''),
        subcategory: initialData.subcategory || '',
        accountId: String(initialData.accountId ?? ''),
        description: initialData.description || '',
        currency: initialData.currency || 'INR',
        notes: initialData.notes || '',
      });
    } else {
      const nextType = lockedType || 'EXPENSE';
      const matchingCats = categories.filter((c) => c.categoryType === nextType);
      setForm({
        transactionType: nextType,
        amount: '',
        transactionDate: toInputDateTimeLocal(),
        categoryId: matchingCats[0] ? String(matchingCats[0].categoryId) : '',
        subcategory: '',
        accountId: accounts[0] ? String(accounts[0].accountId) : '',
        description: '',
        currency: accounts[0]?.currency || 'INR',
        notes: '',
      });
    }
  }, [isOpen, initialData, lockedType, categories, accounts]);

  const handleTypeChange = (nextType) => {
    const matching = categories.filter((c) => c.categoryType === nextType);
    setForm((prev) => ({
      ...prev,
      transactionType: nextType,
      categoryId: matching[0] ? String(matching[0].categoryId) : '',
    }));
  };

  const handleAccountChange = (accId) => {
    const selected = accounts.find((a) => String(a.accountId) === String(accId));
    setForm((prev) => ({
      ...prev,
      accountId: accId,
      currency: selected?.currency || prev.currency,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return; // Prevent accidental duplicate submissions
    setError('');

    const numAmount = Number(form.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    const parsedDate = new Date(form.transactionDate);
    if (!form.transactionDate || Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid transaction date.');
      return;
    }
    if (!form.description.trim() || form.description.trim().length > 255) {
      setError('Description is required and must be 255 characters or fewer.');
      return;
    }
    if (!form.categoryId) {
      setError('Please select a category.');
      return;
    }
    const selectedCategory = filteredCategories.find(
      (c) => String(c.categoryId) === String(form.categoryId)
    );
    if (!selectedCategory) {
      setError('Selected category does not match the transaction type.');
      return;
    }
    if (!form.accountId) {
      setError('Please select an account (create one in Accounts if none exist).');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        transactionType: form.transactionType,
        amount: Math.round(numAmount * 100) / 100,
        transactionDate: parsedDate.toISOString(),
        categoryId: Number(form.categoryId),
        subcategory: form.subcategory.trim(),
        accountId: Number(form.accountId),
        description: form.description.trim(),
        currency: form.currency.trim().toUpperCase(),
        notes: form.notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={
        isEdit
          ? 'Edit Transaction'
          : `Add ${
              lockedType === 'INCOME' ? 'Income' : lockedType === 'EXPENSE' ? 'Expense' : 'Transaction'
            }`
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="transaction-form" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Transaction'}
          </button>
        </>
      }
    >
      <ErrorState message={error} onDismiss={() => setError('')} />

      <form id="transaction-form" onSubmit={handleSubmit} className="form-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="tx-type">Transaction Type *</label>
          <select
            id="tx-type"
            className="form-control"
            value={form.transactionType}
            disabled={Boolean(lockedType)}
            onChange={(e) => handleTypeChange(e.target.value)}
          >
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tx-amount">Amount *</label>
          <input
            id="tx-amount"
            type="number"
            step="0.01"
            min="0.01"
            className="form-control"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="0.00"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tx-date">Date &amp; Time *</label>
          <input
            id="tx-date"
            type="datetime-local"
            className="form-control"
            value={form.transactionDate}
            onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tx-currency">Currency *</label>
          <CurrencySelect
            id="tx-currency"
            value={form.currency}
            onChange={(val) => setForm({ ...form, currency: val })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tx-category">Category *</label>
          <CategorySelect
            id="tx-category"
            categories={filteredCategories}
            value={form.categoryId}
            onChange={(val) => setForm({ ...form, categoryId: val })}
            includeAllOption={false}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tx-subcategory">Subcategory</label>
          <input
            id="tx-subcategory"
            type="text"
            maxLength={100}
            className="form-control"
            value={form.subcategory}
            onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
            placeholder="e.g., Groceries, Metro, Bonus"
          />
        </div>

        <div className="form-group full-width">
          <label className="form-label" htmlFor="tx-account">Account *</label>
          <AccountSelect
            id="tx-account"
            accounts={accounts}
            value={form.accountId}
            onChange={handleAccountChange}
            includeAllOption={false}
            required
          />
        </div>

        <div className="form-group full-width">
          <label className="form-label" htmlFor="tx-description">Description *</label>
          <input
            id="tx-description"
            type="text"
            maxLength={255}
            className="form-control"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="e.g., Lunch with team, Monthly salary"
            required
          />
        </div>

        <div className="form-group full-width">
          <label className="form-label" htmlFor="tx-notes">Notes</label>
          <textarea
            id="tx-notes"
            rows={2}
            maxLength={500}
            className="form-control"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional details..."
          />
        </div>
      </form>
    </Modal>
  );
}
