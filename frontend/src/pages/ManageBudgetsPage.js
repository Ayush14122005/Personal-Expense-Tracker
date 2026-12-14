import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import {
  createBudget,
  deleteBudget,
  fetchBudgets,
  updateBudget,
} from '../services/budgetService';
import { fetchCategories } from '../services/categoryService';
import { formatCurrency } from '../utils/formatters';
import PageHeader from '../components/PageHeader';
import BudgetSubnav from '../components/BudgetSubnav';
import FilterPanel from '../components/FilterPanel';
import SearchBar from '../components/SearchBar';
import CategorySelect from '../components/CategorySelect';
import CurrencySelect from '../components/CurrencySelect';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import BudgetCard from '../components/BudgetCard';
import BudgetForm from '../components/BudgetForm';
import ConfirmationModal from '../components/ConfirmationModal';

export default function ManageBudgetsPage() {
  const { addToast } = useToast();
  const now = new Date();

  const [filters, setFilters] = useState({
    search: '',
    month: '',
    year: String(now.getFullYear()),
    categoryId: '',
    budgetType: '',
    currency: '',
  });
  const debouncedSearch = useDebounce(filters.search, 250);

  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchCategories('EXPENSE')
      .then((cats) => setCategories(cats || []))
      .catch((err) => setError(err.message));
  }, []);

  const loadBudgets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (filters.month) params.month = filters.month;
      if (filters.year) params.year = filters.year;
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.budgetType) params.budgetType = filters.budgetType;
      if (filters.currency) params.currency = filters.currency;

      const data = await fetchBudgets(params);
      setBudgets(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load budgets.');
      setBudgets([]);
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    filters.month,
    filters.year,
    filters.categoryId,
    filters.budgetType,
    filters.currency,
  ]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  const handleSave = async (payload) => {
    if (editingBudget) {
      await updateBudget(editingBudget.budgetId, payload);
      addToast('Budget updated.', 'success');
    } else {
      await createBudget(payload);
      addToast('Budget created.', 'success');
    }
    await loadBudgets();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBudget(deleteTarget.budgetId);
      addToast('Budget deleted.', 'success');
      setDeleteTarget(null);
      await loadBudgets();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Manage Budgets"
        subtitle="Create, search, filter, and adjust overall and category-wise monthly budgets."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingBudget(null);
              setFormOpen(true);
            }}
          >
            <Plus size={18} /> Add Budget
          </button>
        }
      />

      <BudgetSubnav />
      <ErrorState message={error} onRetry={loadBudgets} onDismiss={() => setError('')} />

      <div className="card">
        <FilterPanel
          onReset={() =>
            setFilters({
              search: '',
              month: '',
              year: '',
              categoryId: '',
              budgetType: '',
              currency: '',
            })
          }
        >
          <SearchBar
            value={filters.search}
            onChange={(val) => setFilters((p) => ({ ...p, search: val }))}
            placeholder="Search budgets..."
          />
          <select
            className="form-control"
            value={filters.budgetType}
            onChange={(e) => setFilters((p) => ({ ...p, budgetType: e.target.value }))}
            aria-label="Filter by budget scope"
          >
            <option value="">All Scopes</option>
            <option value="OVERALL">Overall Monthly</option>
            <option value="CATEGORY">Category-Wise</option>
          </select>
          <select
            className="form-control"
            value={filters.month}
            onChange={(e) => setFilters((p) => ({ ...p, month: e.target.value }))}
            aria-label="Filter by month"
          >
            <option value="">All Months</option>
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2000, m - 1, 1).toLocaleString('en-US', { month: 'long' })}
              </option>
            ))}
          </select>
          <input
            type="number"
            className="form-control"
            placeholder="Year"
            value={filters.year}
            onChange={(e) => setFilters((p) => ({ ...p, year: e.target.value }))}
            aria-label="Filter by year"
          />
          <CategorySelect
            categories={categories}
            value={filters.categoryId}
            onChange={(val) => setFilters((p) => ({ ...p, categoryId: val }))}
          />
          <CurrencySelect
            value={filters.currency}
            onChange={(val) => setFilters((p) => ({ ...p, currency: val }))}
            includeAllOption
          />
        </FilterPanel>

        {loading ? (
          <LoadingSkeleton rows={4} columns={3} />
        ) : budgets.length === 0 ? (
          <EmptyState
            title="No budgets found"
            description="Create an overall or category-wise monthly budget to track spending limits."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingBudget(null);
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> Create First Budget
              </button>
            }
          />
        ) : (
          <div className="cards-grid">
            {budgets.map((b) => (
              <BudgetCard
                key={b.budgetId}
                budget={b}
                onEdit={(item) => {
                  setEditingBudget(item);
                  setFormOpen(true);
                }}
                onDelete={(item) => setDeleteTarget(item)}
              />
            ))}
          </div>
        )}
      </div>

      <BudgetForm
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingBudget(null);
        }}
        onSubmit={handleSave}
        initialData={editingBudget}
        categories={categories}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Budget"
        message="Are you sure you want to delete this budget limit?"
        details={
          deleteTarget
            ? [
                { label: 'Budget', value: deleteTarget.budgetName },
                { label: 'Period', value: `${deleteTarget.budgetMonth}/${deleteTarget.budgetYear}` },
                { label: 'Amount', value: formatCurrency(deleteTarget.budgetAmount, deleteTarget.currency) },
              ]
            : []
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
