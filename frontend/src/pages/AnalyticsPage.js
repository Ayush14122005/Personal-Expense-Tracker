import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  Layers,
  Percent,
  PiggyBank,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  fetchAccountAnalytics,
  fetchCategoryAnalytics,
  fetchDailyAnalytics,
  fetchDashboardSummary,
  fetchMonthlyOverview,
} from '../services/dashboardService';
import { fetchCategories } from '../services/categoryService';
import { fetchAccounts } from '../services/accountService';
import { formatCurrency } from '../utils/formatters';
import {
  computePercentageChange,
  getPeriodAndPreviousRange,
} from '../utils/analyticsHelpers';
import PageHeader from '../components/PageHeader';
import SummaryCard from '../components/SummaryCard';
import FilterPanel from '../components/FilterPanel';
import CategorySelect from '../components/CategorySelect';
import AccountSelect from '../components/AccountSelect';
import CurrencySelect from '../components/CurrencySelect';
import DateRangeFilter from '../components/DateRangeFilter';
import ErrorState from '../components/ErrorState';
import MonthlyIncomeExpenseChart from '../components/charts/MonthlyIncomeExpenseChart';
import ExpenseCategoryDonutChart from '../components/charts/ExpenseCategoryDonutChart';
import IncomeCategoryDonutChart from '../components/charts/IncomeCategoryDonutChart';
import MonthlySavingsTrendChart from '../components/charts/MonthlySavingsTrendChart';
import AccountExpenseBarChart from '../components/charts/AccountExpenseBarChart';
import DailySpendingTrendChart from '../components/charts/DailySpendingTrendChart';
import CategoryComparisonBarChart from '../components/charts/CategoryComparisonBarChart';
import IncomeVsExpenseChart from '../components/charts/IncomeVsExpenseChart';

export default function AnalyticsPage() {
  const [period, setPeriod] = useState('all_time');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState('INR');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [dailyMonth, setDailyMonth] = useState('');

  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);

  const [overallList, setOverallList] = useState([]);
  const [prevOverallList, setPrevOverallList] = useState([]);
  const [monthlyRows, setMonthlyRows] = useState([]);
  const [categoryRows, setCategoryRows] = useState([]);
  const [accountRows, setAccountRows] = useState([]);
  const [dailyData, setDailyData] = useState({ days: [], statsByCurrency: [] });

  const [loading, setLoading] = useState(true);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [error, setError] = useState('');
  const [dailyError, setDailyError] = useState('');

  const periodBounds = useMemo(
    () => getPeriodAndPreviousRange(period, customStart, customEnd),
    [period, customStart, customEnd]
  );

  useEffect(() => {
    Promise.all([fetchCategories(), fetchAccounts()])
      .then(([cats, accs]) => {
        setCategories(cats || []);
        setAccounts(accs || []);
      })
      .catch((err) => setError(err.message));
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const baseParams = {};
      if (periodBounds.current.startDate) baseParams.startDate = periodBounds.current.startDate;
      if (periodBounds.current.endDate) baseParams.endDate = periodBounds.current.endDate;
      if (selectedCurrency) baseParams.currency = selectedCurrency;

      const scopedParams = { ...baseParams };
      if (selectedCategoryId) scopedParams.categoryId = selectedCategoryId;
      if (selectedAccountId) scopedParams.accountId = selectedAccountId;

      const catChartParams = { ...baseParams };
      if (selectedAccountId) catChartParams.accountId = selectedAccountId;

      const accChartParams = { ...baseParams };
      if (selectedCategoryId) accChartParams.categoryId = selectedCategoryId;

      const prevParams = periodBounds.previous
        ? {
            ...scopedParams,
            startDate: periodBounds.previous.startDate,
            endDate: periodBounds.previous.endDate,
          }
        : null;

      const [overall, prevOverall, monthly, catSummary, accSummary] = await Promise.all([
        fetchDashboardSummary(scopedParams),
        prevParams ? fetchDashboardSummary(prevParams) : Promise.resolve([]),
        fetchMonthlyOverview(scopedParams),
        fetchCategoryAnalytics(catChartParams),
        fetchAccountAnalytics(accChartParams),
      ]);

      setOverallList(overall || []);
      setPrevOverallList(prevOverall || []);
      setMonthlyRows(monthly || []);
      setCategoryRows(catSummary || []);
      setAccountRows(accSummary || []);
    } catch (err) {
      setError(err.message || 'Failed to load financial analytics from Oracle SQL.');
    } finally {
      setLoading(false);
    }
  }, [
    periodBounds,
    selectedCurrency,
    selectedCategoryId,
    selectedAccountId,
  ]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const availableMonths = useMemo(() => {
    const set = new Set(
      monthlyRows
        .filter((r) => !selectedCurrency || r.currency === selectedCurrency)
        .map((r) => r.yearMonth)
    );
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [monthlyRows, selectedCurrency]);

  useEffect(() => {
    if (availableMonths.length > 0 && (!dailyMonth || !availableMonths.includes(dailyMonth))) {
      setDailyMonth(availableMonths[0]);
    } else if (availableMonths.length === 0 && !dailyMonth) {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      setDailyMonth(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`);
    }
  }, [availableMonths, dailyMonth]);

  const loadDaily = useCallback(async () => {
    if (!dailyMonth) return;
    setDailyLoading(true);
    setDailyError('');
    try {
      const params = { month: dailyMonth };
      if (selectedCurrency) params.currency = selectedCurrency;
      if (selectedCategoryId) params.categoryId = selectedCategoryId;
      if (selectedAccountId) params.accountId = selectedAccountId;
      const res = await fetchDailyAnalytics(params);
      setDailyData(res || { days: [], statsByCurrency: [] });
    } catch (err) {
      setDailyError(err.message || 'Failed to load daily spending data.');
    } finally {
      setDailyLoading(false);
    }
  }, [dailyMonth, selectedCurrency, selectedCategoryId, selectedAccountId]);

  useEffect(() => {
    loadDaily();
  }, [loadDaily]);

  const activeCurrency = selectedCurrency || overallList[0]?.currency || 'INR';

  const activeSummary = useMemo(() => {
    return (
      overallList.find((s) => s.currency === activeCurrency) || {
        currency: activeCurrency,
        totalIncome: 0,
        totalExpenses: 0,
        netSavings: 0,
        savingsRate: 0,
        averageMonthlyExpenses: 0,
        totalTransactions: 0,
        activeMonths: 0,
      }
    );
  }, [overallList, activeCurrency]);

  const prevSummary = useMemo(() => {
    if (!periodBounds.previous) return null;
    return prevOverallList.find((s) => s.currency === activeCurrency) || null;
  }, [prevOverallList, activeCurrency, periodBounds.previous]);

  const dailyStatsForCurrency = useMemo(
    () => (dailyData.statsByCurrency || []).find((s) => s.currency === activeCurrency) || null,
    [dailyData.statsByCurrency, activeCurrency]
  );

  const handleResetFilters = () => {
    setPeriod('all_time');
    setCustomStart('');
    setCustomEnd('');
    setSelectedCategoryId('');
    setSelectedAccountId('');
    setSelectedCurrency('INR');
    setSelectedMonth('');
  };

  return (
    <div>
      <PageHeader
        title="Financial Analytics"
        subtitle="Interactive trends, category distributions, account insights, and daily spending behavior."
      />

      <ErrorState message={error} onRetry={loadAnalytics} onDismiss={() => setError('')} />

      <div className="card" style={{ marginBottom: 20 }}>
        <FilterPanel onReset={handleResetFilters}>
          <select
            className="form-control"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            aria-label="Select time period"
          >
            <option value="all_time">All Time</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="last_3_months">Last 3 Months</option>
            <option value="this_year">This Year</option>
            <option value="custom">Custom Range</option>
          </select>

          {period === 'custom' && (
            <DateRangeFilter
              startDate={customStart}
              endDate={customEnd}
              onStartDateChange={setCustomStart}
              onEndDateChange={setCustomEnd}
            />
          )}

          <CategorySelect
            categories={categories}
            value={selectedCategoryId}
            onChange={setSelectedCategoryId}
          />

          <AccountSelect
            accounts={accounts}
            value={selectedAccountId}
            onChange={setSelectedAccountId}
          />

          <CurrencySelect
            value={selectedCurrency}
            onChange={setSelectedCurrency}
          />
        </FilterPanel>
      </div>

      <div className="kpi-grid">
        <SummaryCard
          label={`Total Income (${activeCurrency})`}
          value={formatCurrency(activeSummary.totalIncome, activeCurrency)}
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
          label={`Total Expenses (${activeCurrency})`}
          value={formatCurrency(activeSummary.totalExpenses, activeCurrency)}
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
          label={`Net Savings (${activeCurrency})`}
          value={formatCurrency(activeSummary.netSavings, activeCurrency)}
          delta={
            periodBounds.previous
              ? computePercentageChange(activeSummary.netSavings, prevSummary?.netSavings)
              : null
          }
          hint="Income minus Expenses"
          variant={activeSummary.netSavings >= 0 ? 'income' : 'expense'}
          icon={PiggyBank}
        />
        <SummaryCard
          label="Savings Rate"
          value={activeSummary.totalIncome > 0 ? `${activeSummary.savingsRate}%` : 'N/A'}
          delta={
            periodBounds.previous && activeSummary.totalIncome > 0
              ? computePercentageChange(activeSummary.savingsRate, prevSummary?.savingsRate)
              : null
          }
          hint={activeSummary.totalIncome > 0 ? '(Net Savings / Income) × 100' : 'Zero income'}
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
          label={`Avg Monthly Expenses (${activeCurrency})`}
          value={formatCurrency(activeSummary.averageMonthlyExpenses, activeCurrency)}
          delta={
            periodBounds.previous
              ? computePercentageChange(
                  activeSummary.averageMonthlyExpenses,
                  prevSummary?.averageMonthlyExpenses,
                  { lowerIsBetter: true }
                )
              : null
          }
          hint="Total Expenses / Number of Months"
          icon={CalendarRange}
        />
      </div>

      <div className="charts-grid">
        {/* Chart 1 */}
        <MonthlyIncomeExpenseChart
          data={monthlyRows.filter((r) => r.currency === activeCurrency)}
          currency={activeCurrency}
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />

        {/* Chart 4 */}
        <MonthlySavingsTrendChart
          data={monthlyRows.filter((r) => r.currency === activeCurrency)}
          currency={activeCurrency}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />

        {/* Chart 2 */}
        <ExpenseCategoryDonutChart
          data={categoryRows.filter((r) => r.currency === activeCurrency)}
          currency={activeCurrency}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={setSelectedCategoryId}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />

        {/* Chart 3 */}
        <IncomeCategoryDonutChart
          data={categoryRows.filter((r) => r.currency === activeCurrency)}
          currency={activeCurrency}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />

        {/* Chart 5 */}
        <AccountExpenseBarChart
          data={accountRows.filter((r) => r.currency === activeCurrency)}
          currency={activeCurrency}
          selectedAccountId={selectedAccountId}
          onSelectAccount={setSelectedAccountId}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />

        {/* Chart 8 */}
        <IncomeVsExpenseChart
          totalIncome={activeSummary.totalIncome}
          totalExpenses={activeSummary.totalExpenses}
          netSavings={activeSummary.netSavings}
          savingsRate={activeSummary.savingsRate}
          currency={activeCurrency}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />

        {/* Chart 6 */}
        <DailySpendingTrendChart
          days={dailyData.days}
          stats={dailyStatsForCurrency}
          currency={activeCurrency}
          selectedMonth={dailyMonth}
          availableMonths={availableMonths}
          onMonthChange={setDailyMonth}
          loading={dailyLoading}
          error={dailyError}
          onRetry={loadDaily}
        />

        {/* Chart 7 */}
        <CategoryComparisonBarChart
          data={categoryRows.filter((r) => r.currency === activeCurrency)}
          currency={activeCurrency}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />
      </div>
    </div>
  );
}
