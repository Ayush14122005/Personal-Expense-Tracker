import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, CalendarClock, Hash, Plus, TrendingDown } from 'lucide-react';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import {
  createExpense,
  deleteExpense,
  fetchExpenses,
  fetchExpenseSummary,
  updateExpense,
} from '../services/expenseService';
import { fetchCategories } from '../services/categoryService';
import { fetchAccounts } from '../services/accountService';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import PageHeader from '../components/PageHeader';
import SummaryCard from '../components/SummaryCard';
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
  categoryId: '',
  accountId: '',
  currency: '',
  startDate: '',
  endDate: '',
  page: 1,
  limit: 15,
  sortBy: 'date',
  sortOrder: 'desc',
};

export default function ExpensesPage() {
  const { addToast } = useToast();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const debouncedSearch = useDebounce(filters.search, 300);

  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [summaryData, setSummaryData] = useState({ overall: [], latestTransaction: null });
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
      const [cats, accs] = await Promise.all([fetchCategories('EXPENSE'), fetchAccounts()]);
      setCategories(cats || []);
      setAccounts(accs || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadData = useCallback(async () => {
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
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.accountId) params.accountId = filters.accountId;
      if (filters.currency) params.currency = filters.currency;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;

      const summaryParams = {};
      if (filters.startDate) summaryParams.startDate = filters.startDate;
      if (filters.endDate) summaryParams.endDate = filters.endDate;
      if (filters.categoryId) summaryParams.categoryId = filters.categoryId;
      if (filters.accountId) summaryParams.accountId = filters.accountId;
      if (filters.currency) summaryParams.currency = filters.currency;

      const [listRes, summaryRes] = await Promise.all([
        fetchExpenses(params),
        fetchExpenseSummary(summaryParams),
      ]);
      setRecords(listRes.data || []);
      setPagination(listRes.pagination || null);
      setSummaryData(summaryRes || { overall: [], latestTransaction: null });
    } catch (err) {
      setError(err.message || 'Failed to load expense records.');
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [
    filters.page,
    filters.limit,
    filters.sortBy,
    filters.sortOrder,
    filters.categoryId,
    filters.accountId,
    filters.currency,
    filters.startDate,
    filters.endDate,
    debouncedSearch,
  ]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSummary = useMemo(() => {
    const list = summaryData.overall || [];
    if (list.length === 0) {
      return {
        currency: filters.currency || 'INR',
        totalExpenses: 0,
        expenseCount: 0,
        averageExpense: 0,
      };
    }
    return list.find((s) => s.currency === filters.currency) || list[0];
  }, [summaryData.overall, filters.currency]);

  const handleSave = async (payload) => {
    if (editingTx) {
      await updateExpense(editingTx.transactionId, payload);
      addToast('Expense record updated.', 'success');
    } else {
      await createExpense(payload);
      addToast('Expense record added.', 'success');
    }
    await loadData();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteExpense(deleteTarget.transactionId);
      addToast('Expense record deleted.', 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
      addToast(err.message, 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const latest = summaryData.latestTransaction;

  return (
    <div>
      <PageHeader
        title="Expense Management"
        subtitle="Record, categorise, sort, and monitor all outgoing expenses."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingTx(null);
              setFormOpen(true);
            }}
          >
            <Plus size={18} /> Add Expense
          </button>
        }
      />

      <ErrorState message={error} onRetry={loadData} onDismiss={() => setError('')} />

      <div className="kpi-grid">
        <SummaryCard
          label={`Total Expenses (${activeSummary.currency})`}
          value={formatCurrency(activeSummary.totalExpenses, activeSummary.currency)}
          hint={
            summaryData.overall?.length > 1
              ? `Showing ${activeSummary.currency}; filter currency for others`
              : 'Selected period'
          }
          variant="expense"
          icon={TrendingDown}
        />
        <SummaryCard
          label="Expense Transactions"
          value={String(activeSummary.expenseCount || 0)}
          hint={`Currency: ${activeSummary.currency}`}
          icon={Hash}
        />
        <SummaryCard
          label={`Average Expense (${activeSummary.currency})`}
          value={formatCurrency(activeSummary.averageExpense, activeSummary.currency)}
          hint="Mean per expense entry"
          icon={Calculator}
        />
        <SummaryCard
          label="Latest Expense"
          value={latest ? formatCurrency(latest.amount, latest.currency) : '—'}
          hint={latest ? `${latest.description} • ${formatDateTime(latest.transactionDate)}` : 'No expenses recorded yet'}
          icon={CalendarClock}
        />
      </div>

      <div className="card">
        <FilterPanel onReset={() => setFilters(INITIAL_FILTERS)}>
          <SearchBar
            value={filters.search}
            onChange={(val) => setFilters((p) => ({ ...p, search: val, page: 1 }))}
            placeholder="Search expenses..."
          />
          <CategorySelect
            categories={categories}
            value={filters.categoryId}
            onChange={(val) => setFilters((p) => ({ ...p, categoryId: val, page: 1 }))}
            allLabel="All Expense Categories"
          />
          <AccountSelect
            accounts={accounts}
            value={filters.accountId}
            onChange={(val) => setFilters((p) => ({ ...p, accountId: val, page: 1 }))}
          />
          <CurrencySelect
            value={filters.currency}
            onChange={(val) => setFilters((p) => ({ ...p, currency: val, page: 1 }))}
            includeAllOption
          />
          <DateRangeFilter
            startDate={filters.startDate}
            endDate={filters.endDate}
            onStartDateChange={(val) => setFilters((p) => ({ ...p, startDate: val, page: 1 }))}
            onEndDateChange={(val) => setFilters((p) => ({ ...p, endDate: val, page: 1 }))}
          />
        </FilterPanel>

        {loading ? (
          <LoadingSkeleton rows={6} columns={7} />
        ) : (
          <>
            <TransactionTable
              transactions={records}
              sortBy={filters.sortBy}
              sortOrder={filters.sortOrder}
              onSortChange={(field) =>
                setFilters((p) => ({
                  ...p,
                  sortBy: field,
                  sortOrder: p.sortBy === field && p.sortOrder === 'desc' ? 'asc' : 'desc',
                  page: 1,
                }))
              }
              showIdColumn={false}
              showSubcategoryColumn={false}
              showTypeColumn={false}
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
                  <Plus size={16} /> Record First Expense
                </button>
              }
            />
            <Pagination
              pagination={pagination}
              onPageChange={(nextPage) => setFilters((p) => ({ ...p, page: nextPage }))}
              onPageSizeChange={(nextLimit) =>
                setFilters((p) => ({ ...p, limit: nextLimit, page: 1 }))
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
        lockedType="EXPENSE"
        categories={categories}
        accounts={accounts}
      />

      <TransactionDetailsModal
        transaction={viewingTx}
        onClose={() => setViewingTx(null)}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Expense Record"
        message="Are you sure you want to delete this expense entry?"
        details={
          deleteTarget
            ? [
                { label: 'Description', value: deleteTarget.description },
                { label: 'Category', value: deleteTarget.categoryName },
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
