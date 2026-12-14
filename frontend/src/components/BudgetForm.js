import React, { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import ErrorState from './ErrorState';
import CategorySelect from './CategorySelect';
import CurrencySelect from './CurrencySelect';

export default function BudgetForm({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  categories = [],
  defaultMonth,
  defaultYear,
}) {
  const isEdit = Boolean(initialData);
  const now = new Date();

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.categoryType === 'EXPENSE'),
    [categories]
  );

  const [form, setForm] = useState({
    budgetType: 'CATEGORY',
    categoryId: '',
    budgetName: '',
    budgetAmount: '',
    budgetMonth: String(defaultMonth || now.getMonth() + 1),
    budgetYear: String(defaultYear || now.getFullYear()),
    currency: 'INR',
    warningThreshold: '70',
    criticalThreshold: '90',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialData) {
      setForm({
        budgetType: initialData.budgetType || 'CATEGORY',
        categoryId: initialData.categoryId ? String(initialData.categoryId) : '',
        budgetName: initialData.budgetName || '',
        budgetAmount: String(initialData.budgetAmount ?? ''),
        budgetMonth: String(initialData.budgetMonth),
        budgetYear: String(initialData.budgetYear),
        currency: initialData.currency || 'INR',
        warningThreshold: String(initialData.warningThreshold ?? 70),
        criticalThreshold: String(initialData.criticalThreshold ?? 90),
      });
    } else {
      setForm({
        budgetType: 'CATEGORY',
        categoryId: expenseCategories[0] ? String(expenseCategories[0].categoryId) : '',
        budgetName: '',
        budgetAmount: '',
        budgetMonth: String(defaultMonth || now.getMonth() + 1),
        budgetYear: String(defaultYear || now.getFullYear()),
        currency: 'INR',
        warningThreshold: '70',
        criticalThreshold: '90',
      });
    }
  }, [isOpen, initialData, expenseCategories, defaultMonth, defaultYear]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    const amt = Number(form.budgetAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Budget amount must be greater than 0.');
      return;
    }
    if (form.budgetType === 'CATEGORY' && !form.categoryId) {
      setError('Please select an expense category.');
      return;
    }
    const warn = Number(form.warningThreshold);
    const crit = Number(form.criticalThreshold);
    if (warn <= 0 || crit <= warn || crit > 100) {
      setError('Thresholds must satisfy 0 < Warning < Critical <= 100.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        budgetType: form.budgetType,
        categoryId: form.budgetType === 'CATEGORY' ? Number(form.categoryId) : null,
        budgetName: form.budgetName.trim() || null,
        budgetAmount: Math.round(amt * 100) / 100,
        budgetMonth: Number(form.budgetMonth),
        budgetYear: Number(form.budgetYear),
        currency: form.currency,
        warningThreshold: warn,
        criticalThreshold: crit,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={isEdit ? 'Edit Budget' : 'Create Monthly Budget'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="budget-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Budget'}
          </button>
        </>
      }
    >
      <ErrorState message={error} onDismiss={() => setError('')} />
      <form id="budget-form" onSubmit={handleSubmit} className="form-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="b-type">Budget Scope *</label>
          <select
            id="b-type"
            className="form-control"
            value={form.budgetType}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                budgetType: e.target.value,
                categoryId:
                  e.target.value === 'CATEGORY'
                    ? p.categoryId || (expenseCategories[0] ? String(expenseCategories[0].categoryId) : '')
                    : '',
              }))
            }
          >
            <option value="CATEGORY">Category-Wise Budget</option>
            <option value="OVERALL">Overall Monthly Budget</option>
          </select>
        </div>

        {form.budgetType === 'CATEGORY' ? (
          <div className="form-group">
            <label className="form-label" htmlFor="b-cat">Expense Category *</label>
            <CategorySelect
              id="b-cat"
              categories={expenseCategories}
              value={form.categoryId}
              onChange={(val) => setForm({ ...form, categoryId: val })}
              includeAllOption={false}
              required
            />
          </div>
        ) : (
          <div className="form-group">
            <label className="form-label" htmlFor="b-name">Budget Name</label>
            <input
              id="b-name"
              type="text"
              className="form-control"
              value={form.budgetName}
              onChange={(e) => setForm({ ...form, budgetName: e.target.value })}
              placeholder="Overall Monthly Budget"
            />
          </div>
        )}

        {form.budgetType === 'CATEGORY' && (
          <div className="form-group full-width">
            <label className="form-label" htmlFor="b-name-cat">Custom Budget Label (Optional)</label>
            <input
              id="b-name-cat"
              type="text"
              className="form-control"
              value={form.budgetName}
              onChange={(e) => setForm({ ...form, budgetName: e.target.value })}
              placeholder="e.g., Monthly Dining Cap"
            />
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="b-amount">Budget Amount *</label>
          <input
            id="b-amount"
            type="number"
            min="0.01"
            step="0.01"
            className="form-control"
            value={form.budgetAmount}
            onChange={(e) => setForm({ ...form, budgetAmount: e.target.value })}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="b-curr">Currency *</label>
          <CurrencySelect
            id="b-curr"
            value={form.currency}
            onChange={(val) => setForm({ ...form, currency: val })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="b-month">Month *</label>
          <select
            id="b-month"
            className="form-control"
            value={form.budgetMonth}
            onChange={(e) => setForm({ ...form, budgetMonth: e.target.value })}
          >
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2000, m - 1, 1).toLocaleString('en-US', { month: 'long' })} ({m})
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="b-year">Year *</label>
          <input
            id="b-year"
            type="number"
            min="2000"
            max="2100"
            className="form-control"
            value={form.budgetYear}
            onChange={(e) => setForm({ ...form, budgetYear: e.target.value })}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="b-warn">Warning Threshold (%)</label>
          <input
            id="b-warn"
            type="number"
            min="1"
            max="98"
            className="form-control"
            value={form.warningThreshold}
            onChange={(e) => setForm({ ...form, warningThreshold: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="b-crit">Critical Threshold (%)</label>
          <input
            id="b-crit"
            type="number"
            min="2"
            max="100"
            className="form-control"
            value={form.criticalThreshold}
            onChange={(e) => setForm({ ...form, criticalThreshold: e.target.value })}
          />
        </div>
      </form>
    </Modal>
  );
}
