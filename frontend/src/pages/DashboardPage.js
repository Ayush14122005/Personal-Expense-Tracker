import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarRange,
  Landmark,
  Layers,
  Percent,
  PiggyBank,
  Plus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchCategoryAnalytics,
  fetchDashboardSummary,
  fetchMonthlyOverview,
  fetchRecentTransactions,
} from '../services/dashboardService';
import { createTransaction } from '../services/transactionService';
import { fetchCategories } from '../services/categoryService';
import { fetchAccounts } from '../services/accountService';
import { formatCurrency } from '../utils/formatters';
import {
  computePercentageChange,
  getPeriodAndPreviousRange,
} from '../utils/analyticsHelpers';
import PageHeader from '../components/PageHeader';
import SummaryCard from '../components/SummaryCard';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import TransactionTable from '../components/TransactionTable';
import TransactionForm from '../components/TransactionForm';
import MonthlyIncomeExpenseChart from '../components/charts/MonthlyIncomeExpenseChart';
import ExpenseCategoryDonutChart from '../components/charts/ExpenseCategoryDonutChart';
import MonthlySavingsTrendChart from '../components/charts/MonthlySavingsTrendChart';
import IncomeVsExpenseChart from '../components/charts/IncomeVsExpenseChart';

export default function DashboardPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [period, setPeriod] = useState('all_time');
  const [selectedCurrency, setSelectedCurrency] = useState('');
  const [summaryList, setSummaryList] = useState([]);
  const [prevSummaryList, setPrevSummaryList] = useState([]);
  const [monthlyRows, setMonthlyRows] = useState([]);
  const [categoryRows, setCategoryRows] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickLockedType, setQuickLockedType] = useState(null);

  const periodBounds = useMemo(() => getPeriodAndPreviousRange(period), [period]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const currentParams = {};
      if (periodBounds.current.startDate) currentParams.startDate = periodBounds.current.startDate;
      if (periodBounds.current.endDate) currentParams.endDate = periodBounds.current.endDate;

      const prevParams = periodBounds.previous
        ? {
            startDate: periodBounds.previous.startDate,
            endDate: periodBounds.previous.endDate,
          }
        : null;

      const [summaries, prevSummaries, monthly, catSummary, recent, accs, cats] =
        await Promise.all([
          fetchDashboardSummary(currentParams),
          prevParams ? fetchDashboardSummary(prevParams) : Promise.resolve([]),
          fetchMonthlyOverview(currentParams),
          fetchCategoryAnalytics(currentParams),
          fetchRecentTransactions(6),
          fetchAccounts(),
          fetchCategories(),
        ]);

      setSummaryList(summaries || []);
      setPrevSummaryList(prevSummaries || []);
      setMonthlyRows(monthly || []);
      setCategoryRows(catSummary || []);
      setRecentTransactions(recent || []);
      setAccounts(accs || []);
      setCategories(cats || []);

      if (summaries && summaries.length > 0 && !selectedCurrency) {
        setSelectedCurrency(summaries[0].currency);
      }
    } catch (err) {
      setError(err.message || 'Unable to load dashboard summary from Oracle SQL.');
    } finally {
      setLoading(false);
    }
  }, [periodBounds, selectedCurrency]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeSummary = useMemo(() => {
    if (summaryList.length === 0) {
      return {
        currency: selectedCurrency || accounts[0]?.currency || 'INR',
        totalIncome: 0,
        totalExpenses: 0,
        netSavings: 0,
        savingsRate: 0,
        averageMonthlyExpenses: 0,
        totalTransactions: 0,
        activeMonths: 0,
      };
    }
    return summaryList.find((s) => s.currency === selectedCurrency) || summaryList[0];
  }, [summaryList, selectedCurrency, accounts]);

  const prevSummary = useMemo(() => {
    if (!periodBounds.previous) return null;
    return prevSummaryList.find((s) => s.currency === activeSummary.currency) || null;
  }, [prevSummaryList, activeSummary.currency, periodBounds.previous]);

  const balanceSummary = useMemo(() => {
    const targetCurrency = activeSummary.currency;
    const matchingAccounts = accounts.filter((a) => a.currency === targetCurrency);
    if (matchingAccounts.length === 0) {
      return { available: false, label: 'No accounts in currency', value: 'Unavailable' };
    }
    if (matchingAccounts.some((a) => !a.hasReliableBalance)) {
      return {
        available: false,
        label: 'Mixed currencies in an account prevent combined summation',
        value: 'Unavailable',
      };
    }
    const sum = matchingAccounts.reduce((acc, item) => acc + Number(item.currentBalance || 0), 0);
    return {
      available: true,
      label: `Across ${matchingAccounts.length} ${targetCurrency} account(s)`,
      value: formatCurrency(sum, targetCurrency),
    };
  }, [accounts, activeSummary.currency]);

  const monthlyFiltered = useMemo(
    () => monthlyRows.filter((r) => r.currency === activeSummary.currency),
    [monthlyRows, activeSummary.currency]
  );

  const categoryFiltered = useMemo(
    () => categoryRows.filter((r) => r.currency === activeSummary.currency),
    [categoryRows, activeSummary.currency]
  );

  const handleQuickCreate = async (payload) => {
    await createTransaction(payload);
    addToast('Transaction recorded successfully.', 'success');
    await loadDashboard();
  };

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const savingsRateValue =
    activeSummary.totalIncome > 0 ? `${activeSummary.savingsRate}%` : 'N/A';

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.fullName || 'User'}`}
        subtitle={`${todayFormatted} • Financial Period: ${periodBounds.current.label}`}
        actions={
          <>
            <select
              className="form-control"
              style={{ width: 155 }}
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              aria-label="Select financial period"
            >
              <option value="all_time">All Time</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="last_3_months">Last 3 Months</option>
              <option value="this_year">This Year</option>
            </select>

            {summaryList.length > 1 && (
              <select
                className="form-control"
                style={{ width: 100 }}
                value={activeSummary.currency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                aria-label="Select currency"
              >
                {summaryList.map((s) => (
                  <option key={s.currency} value={s.currency}>
                    {s.currency}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setQuickLockedType(null);
                setQuickModalOpen(true);
              }}
            >
              <Plus size={17} /> Quick Add Transaction
            </button>
          </>
        }
      />

      <ErrorState message={error} onRetry={loadDashboard} onDismiss={() => setError('')} />

      {loading ? (
        <div className="card">
          <LoadingSkeleton rows={6} columns={5} />
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <SummaryCard
              label={`Total Income (${activeSummary.currency})`}
              value={formatCurrency(activeSummary.totalIncome, activeSummary.currency)}
              delta={
                periodBounds.previous
                  ? computePercentageChange(activeSummary.totalIncome, prevSummary?.totalIncome)
                  : null
              }
              hint={periodBounds.current.label}
              variant="income"
              icon={TrendingUp}
            />
            <SummaryCard
              label={`Total Expenses (${activeSummary.currency})`}
              value={formatCurrency(activeSummary.totalExpenses, activeSummary.currency)}
              delta={
                periodBounds.previous
                  ? computePercentageChange(
                      activeSummary.totalExpenses,
                      prevSummary?.totalExpenses,
                      { lowerIsBetter: true }
                    )
                  : null
              }
              hint={periodBounds.current.label}
              variant="expense"
              icon={TrendingDown}
            />
            <SummaryCard
              label={`Net Savings (${activeSummary.currency})`}
              value={formatCurrency(activeSummary.netSavings, activeSummary.currency)}
              delta={
                periodBounds.previous
                  ? computePercentageChange(activeSummary.netSavings, prevSummary?.netSavings)
                  : null
              }
              hint="Total Income minus Expenses"
              variant={activeSummary.netSavings >= 0 ? 'income' : 'expense'}
              icon={PiggyBank}
            />
            <SummaryCard
              label="Savings Rate"
              value={savingsRateValue}
              delta={
                periodBounds.previous && activeSummary.totalIncome > 0
                  ? computePercentageChange(activeSummary.savingsRate, prevSummary?.savingsRate)
                  : null
              }
              hint={
                activeSummary.totalIncome > 0
                  ? '(Net Savings / Income) × 100'
                  : 'Zero income in period'
              }
              icon={Percent}
            />
            <SummaryCard
              label="Total Transactions"
              value={String(activeSummary.totalTransactions || 0)}
              delta={
                periodBounds.previous
                  ? computePercentageChange(
                      activeSummary.totalTransactions,
                      prevSummary?.totalTransactions
                    )
                  : null
              }
              hint={`${activeSummary.activeMonths || 0} active month(s)`}
              icon={Layers}
            />
            <SummaryCard
              label={`Avg Monthly Expenses (${activeSummary.currency})`}
              value={formatCurrency(activeSummary.averageMonthlyExpenses, activeSummary.currency)}
              delta={
                periodBounds.previous
                  ? computePercentageChange(
                      activeSummary.averageMonthlyExpenses,
                      prevSummary?.averageMonthlyExpenses,
                      { lowerIsBetter: true }
                    )
                  : null
              }
              hint="Total Expenses / Active Months"
              icon={CalendarRange}
            />
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="kpi-icon-box">
                  <Landmark size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                    Account Balance ({activeSummary.currency})
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{balanceSummary.value}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                    {balanceSummary.label}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setQuickLockedType('INCOME');
                    setQuickModalOpen(true);
                  }}
                >
                  <TrendingUp size={16} color="var(--color-success)" /> Add Income
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setQuickLockedType('EXPENSE');
                    setQuickModalOpen(true);
                  }}
                >
                  <TrendingDown size={16} color="var(--color-danger)" /> Add Expense
                </button>
                <Link to="/analytics" className="btn btn-primary">
                  <BarChart3 size={16} /> Full 8-Chart Analytics
                </Link>
              </div>
            </div>
          </div>

          <div className="charts-grid">
            <MonthlyIncomeExpenseChart
              data={monthlyFiltered}
              currency={activeSummary.currency}
              loading={loading}
              error={error}
              onRetry={loadDashboard}
            />
            <ExpenseCategoryDonutChart
              data={categoryFiltered}
              currency={activeSummary.currency}
              loading={loading}
              error={error}
              onRetry={loadDashboard}
            />
            <MonthlySavingsTrendChart
              data={monthlyFiltered}
              currency={activeSummary.currency}
              loading={loading}
              error={error}
              onRetry={loadDashboard}
            />
            <IncomeVsExpenseChart
              totalIncome={activeSummary.totalIncome}
              totalExpenses={activeSummary.totalExpenses}
              netSavings={activeSummary.netSavings}
              savingsRate={activeSummary.savingsRate}
              currency={activeSummary.currency}
              loading={loading}
              error={error}
              onRetry={loadDashboard}
            />
          </div>

          <div className="card">
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Recent Transactions</h2>
                <p className="page-subtitle">Latest database entries across all accounts.</p>
              </div>
              <Link to="/transactions" className="btn btn-secondary btn-sm">
                View All <ArrowRight size={14} />
              </Link>
            </div>

            <TransactionTable
              transactions={recentTransactions}
              showIdColumn={false}
              showSubcategoryColumn={false}
              showCurrencyColumn={false}
              showActions={false}
              emptyAction={
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setQuickLockedType(null);
                    setQuickModalOpen(true);
                  }}
                >
                  <Plus size={16} /> Add First Transaction
                </button>
              }
            />
          </div>
        </>
      )}

      <TransactionForm
        isOpen={quickModalOpen}
        onClose={() => setQuickModalOpen(false)}
        onSubmit={handleQuickCreate}
        lockedType={quickLockedType}
        categories={categories}
        accounts={accounts}
      />
    </div>
  );
}
