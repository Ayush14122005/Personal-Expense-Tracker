import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import {
  createTransaction,
  deleteTransaction,
  fetchTransactions,
  updateTransaction,
} from '../services/transactionService';
import { fetchCategories } from '../services/categoryService';
import { fetchAccounts } from '../services/accountService';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import PageHeader from '../components/PageHeader';
import FilterPanel from '../components/FilterPanel';
import SearchBar from '../components/SearchBar';
import CategorySelect from '../components/CategorySelect';
import AccountSelect from '../components/AccountSelect';
import CurrencySelect from '../components/CurrencySelect';
import DateRangeFilter from '../components/DateRangeFilter';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import TransactionTable from '../components/TransactionTable';
import Pagination from '../components/Pagination';
import TransactionForm from '../components/TransactionForm';
import TransactionDetailsModal from '../components/TransactionDetailsModal';
import ConfirmationModal from '../components/ConfirmationModal';

const INITIAL_FILTERS = {
  search: '',
  type: '',
  categoryId: '',
  subcategory: '',
  accountId: '',
  currency: '',
  startDate: '',
  endDate: '',
  minAmount: '',
  maxAmount: '',
  page: 1,
  limit: 15,
  sortBy: 'date',
  sortOrder: 'desc',
};

export default function TransactionsPage() {
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const [filters, setFilters] = useState(() => ({
    ...INITIAL_FILTERS,
    search: searchParams.get('search') || '',
  }));

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) {
      setFilters((prev) => ({ ...prev, search: q, page: 1 }));
    }
  }, [searchParams]);

  const debouncedSearch = useDebounce(filters.search, 300);
  const debouncedSubcategory = useDebounce(filters.subcategory, 300);

  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [viewingTx, setViewingTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMetadata = useCallback(async () => {
    try {
      const [cats, accs] = await Promise.all([fetchCategories(), fetchAccounts()]);
      setCategories(cats || []);
      setAccounts(accs || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (debouncedSubcategory.trim()) params.subcategory = debouncedSubcategory.trim();
      if (filters.type) params.type = filters.type;
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.accountId) params.accountId = filters.accountId;
      if (filters.currency) params.currency = filters.currency;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.minAmount !== '') params.minAmount = filters.minAmount;
      if (filters.maxAmount !== '') params.maxAmount = filters.maxAmount;

      const res = await fetchTransactions(params);
      setTransactions(res.data || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message || 'Failed to load transactions.');
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, [
    filters.page,
    filters.limit,
    filters.sortBy,
    filters.sortOrder,
    filters.type,
    filters.categoryId,
    filters.accountId,
    filters.currency,
    filters.startDate,
    filters.endDate,
    filters.minAmount,
    filters.maxAmount,
    debouncedSearch,
    debouncedSubcategory,
  ]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value, page: 1 }));
  };

  const handleSortChange = (field) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: field,
      sortOrder: prev.sortBy === field && prev.sortOrder === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  };

  const handleSave = async (payload) => {
    if (editingTx) {
      await updateTransaction(editingTx.transactionId, payload);
      addToast('Transaction updated successfully.', 'success');
    } else {
      await createTransaction(payload);
      addToast('Transaction added successfully.', 'success');
    }
    await loadTransactions();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTransaction(deleteTarget.transactionId);
      addToast('Transaction deleted.', 'success');
      setDeleteTarget(null);
      await loadTransactions();
    } catch (err) {
      setError(err.message);
      addToast(err.message, 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle="Complete ledger with multi-field filtering, sorting, pagination, and full CRUD."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingTx(null);
              setFormOpen(true);
            }}
          >
            <Plus size={18} /> Add Transaction
          </button>
        }
      />

      <ErrorState message={error} onRetry={loadTransactions} onDismiss={() => setError('')} />

      <div className="card">
        <FilterPanel onReset={() => setFilters(INITIAL_FILTERS)}>
          <SearchBar
            value={filters.search}
            onChange={(val) => handleFilterChange('search', val)}
            placeholder="Search description or ID..."
            ariaLabel="Search transactions by description or ID"
          />

          <select
            className="form-control"
            value={filters.type}
            onChange={(e) => handleFilterChange('type', e.target.value)}
            aria-label="Filter by transaction type"
          >
            <option value="">All Types</option>
            <option value="INCOME">Income</option>
            <option value="EXPENSE">Expense</option>
          </select>

          <CategorySelect
            categories={categories}
            value={filters.categoryId}
            onChange={(val) => handleFilterChange('categoryId', val)}
          />

          <input
            type="text"
            className="form-control"
            placeholder="Subcategory..."
            value={filters.subcategory}
            onChange={(e) => handleFilterChange('subcategory', e.target.value)}
            aria-label="Filter by subcategory"
          />

          <AccountSelect
            accounts={accounts}
            value={filters.accountId}
            onChange={(val) => handleFilterChange('accountId', val)}
          />

          <CurrencySelect
            value={filters.currency}
            onChange={(val) => handleFilterChange('currency', val)}
            includeAllOption
          />

          <DateRangeFilter
            startDate={filters.startDate}
            endDate={filters.endDate}
            onStartDateChange={(val) => handleFilterChange('startDate', val)}
            onEndDateChange={(val) => handleFilterChange('endDate', val)}
          />

          <input
            type="number"
            min="0"
            step="0.01"
            className="form-control"
            placeholder="Min amount"
            value={filters.minAmount}
            onChange={(e) => handleFilterChange('minAmount', e.target.value)}
            aria-label="Minimum amount"
          />

          <input
            type="number"
            min="0"
            step="0.01"
            className="form-control"
            placeholder="Max amount"
            value={filters.maxAmount}
            onChange={(e) => handleFilterChange('maxAmount', e.target.value)}
            aria-label="Maximum amount"
          />
        </FilterPanel>

        {loading ? (
          <LoadingSkeleton rows={6} columns={8} />
        ) : (
          <>
            <TransactionTable
              transactions={transactions}
              sortBy={filters.sortBy}
              sortOrder={filters.sortOrder}
              onSortChange={handleSortChange}
              onView={(tx) => setViewingTx(tx)}
              onEdit={(tx) => {
                setEditingTx(tx);
                setFormOpen(true);
              }}
              onDelete={(tx) => setDeleteTarget(tx)}
              emptyAction={
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setEditingTx(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus size={16} /> Add First Transaction
                </button>
              }
            />
            <Pagination
              pagination={pagination}
              onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
              onPageSizeChange={(nextLimit) =>
                setFilters((prev) => ({ ...prev, limit: nextLimit, page: 1 }))
              }
            />
          </>
        )}
      </div>

      <TransactionForm
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSave}
        initialData={editingTx}
        categories={categories}
        accounts={accounts}
      />

      <TransactionDetailsModal
        transaction={viewingTx}
        onClose={() => setViewingTx(null)}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Transaction"
        message="Are you sure you want to permanently delete this transaction? This action cannot be undone."
        details={
          deleteTarget
            ? [
                { label: 'Transaction ID', value: `#${deleteTarget.transactionId}` },
                { label: 'Description', value: deleteTarget.description },
                { label: 'Date', value: formatDateTime(deleteTarget.transactionDate) },
                { label: 'Amount', value: formatCurrency(deleteTarget.amount, deleteTarget.currency) },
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
