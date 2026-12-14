import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  Hash,
  Percent,
  PiggyBank,
  Plus,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useToast } from '../context/ToastContext';
import {
  createBudget,
  fetchBudgetPerformance,
  fetchBudgetSummary,
} from '../services/budgetService';
import { fetchCategories } from '../services/categoryService';
import { formatCurrency } from '../utils/formatters';
import { formatMonthLabel } from '../utils/analyticsHelpers';
import PageHeader from '../components/PageHeader';
import BudgetSubnav from '../components/BudgetSubnav';
import SummaryCard from '../components/SummaryCard';
import CurrencySelect from '../components/CurrencySelect';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import BudgetComparisonChart from '../components/BudgetComparisonChart';
import BudgetProgressBar from '../components/BudgetProgressBar';
import BudgetForm from '../components/BudgetForm';
import ChartCard from '../components/charts/ChartCard';

const PIE_COLORS = ['#2563eb', '#0f766e', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#65a30d'];

export default function BudgetsDashboardPage() {
  const { addToast } = useToast();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [currency, setCurrency] = useState('INR');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [summary, setSummary] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [sumRes, perfRes, cats] = await Promise.all([
        fetchBudgetSummary({ month, year, currency }),
        fetchBudgetPerformance({ month, year, currency }),
        fetchCategories('EXPENSE'),
      ]);
      setSummary(sumRes);
      setPerformance(perfRes);
      setCategories(cats || []);
    } catch (err) {
      setError(err.message || 'Failed to load budget dashboard.');
    } finally {
      setLoading(false);
    }
  }, [month, year, currency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (payload) => {
    await createBudget(payload);
    addToast('Budget created successfully.', 'success');
    await loadData();
  };

  const categoryBudgets = (summary?.categoryBudgets || []).filter(
    (b) => !categoryFilter || String(b.categoryId) === String(categoryFilter)
  );
  const overspentCategories = categoryBudgets.filter((b) => b.exceededAmount > 0);
  const totalAllocated = categoryBudgets.reduce((s, b) => s + b.budgetAmount, 0);
  const distributionData = categoryBudgets.map((b) => ({
    name: b.categoryName,
    value: b.budgetAmount,
    pct: totalAllocated > 0 ? Number(((b.budgetAmount / totalAllocated) * 100).toFixed(1)) : 0,
  }));
  const monthlyTrend = (performance?.historicalTrend || []).map((t) => ({
    ...t,
    label: formatMonthLabel(t.yearMonth),
  }));

  return (
    <div>
      <PageHeader
        title="Budget Dashboard"
        subtitle="Monitor planned budgets, real-time utilisation, and category overspending."
        actions={
          <>
            <select
              className="form-control"
              style={{ width: 135 }}
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              aria-label="Budget month"
            >
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={m}>
                  {new Date(2000, m - 1, 1).toLocaleString('en-US', { month: 'long' })}
                </option>
              ))}
            </select>
            <input
              type="number"
              className="form-control"
              style={{ width: 95 }}
              value={year || ''}
              min={2000}
              max={2100}
              onChange={(e) => {
                const raw = e.target.value;
                setYear(raw === '' ? '' : Number(raw));
              }}
              aria-label="Budget year"
            />
            <select
              className="form-control"
              style={{ width: 155 }}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter category"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.categoryName}
                </option>
              ))}
            </select>
            <div style={{ width: 95 }}>
              <CurrencySelect value={currency} onChange={setCurrency} />
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
              <Plus size={17} /> Add Budget
            </button>
          </>
        }
      />

      <BudgetSubnav />
      <ErrorState message={error} onRetry={loadData} onDismiss={() => setError('')} />

      {loading ? (
        <div className="card">
          <LoadingSkeleton rows={6} columns={4} />
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <SummaryCard
              label={`Total Monthly Budget (${currency})`}
              value={formatCurrency(summary?.totalMonthlyBudget || 0, currency)}
              hint={
                summary?.overallBudget
                  ? 'Based on Overall Monthly Budget cap'
                  : 'Sum of category budgets'
              }
              icon={Wallet}
            />
            <SummaryCard
              label={`Total Actual Expenses (${currency})`}
              value={formatCurrency(summary?.totalActualExpenses || 0, currency)}
              hint={`${month}/${year}`}
              variant="expense"
              icon={TrendingDown}
            />
            <SummaryCard
              label={`Remaining Budget (${currency})`}
              value={formatCurrency(summary?.remainingBudget || 0, currency)}
              variant={(summary?.remainingBudget || 0) >= 0 ? 'income' : 'expense'}
              icon={PiggyBank}
            />
            <SummaryCard
              label="Overall Utilisation"
              value={`${summary?.overallUtilisationPct || 0}%`}
              variant={
                (summary?.overallUtilisationPct || 0) >= 100
                  ? 'expense'
                  : (summary?.overallUtilisationPct || 0) >= 70
                  ? 'default'
                  : 'income'
              }
              icon={Percent}
            />
            <SummaryCard
              label="Number of Budgets"
              value={String(summary?.budgetCount || 0)}
              hint={`${summary?.overallBudgetCount || 0} overall • ${summary?.categoryBudgetCount || 0} category`}
              icon={Hash}
            />
            <SummaryCard
              label="Exceeded Budgets"
              value={String(summary?.exceededCount || 0)}
              variant={(summary?.exceededCount || 0) > 0 ? 'expense' : 'income'}
              hint={`${summary?.warningOrCriticalCount || 0} warning/critical`}
              icon={AlertOctagon}
            />
          </div>

          <div className="charts-grid">
            <BudgetComparisonChart
              budgets={categoryBudgets}
              currency={currency}
              loading={loading}
              error={error}
            />

            <ChartCard
              title="Budget Utilisation by Category"
              description="Progress bars showing percentage used and remaining amount."
              isEmpty={categoryBudgets.length === 0}
              emptyTitle="No category budgets configured"
              emptyDescription="Add category budgets to track utilisation thresholds."
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {categoryBudgets.map((b) => (
                  <div key={b.budgetId}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: '0.86rem' }}>
                      <strong>{b.categoryName}</strong>
                      <span>
                        {formatCurrency(b.actualExpenses, currency)} /{' '}
                        {formatCurrency(b.budgetAmount, currency)} (Rem:{' '}
                        {formatCurrency(b.remainingBudget, currency)})
                      </span>
                    </div>
                    <BudgetProgressBar utilisationPct={b.utilisationPct} status={b.status} />
                  </div>
                ))}
              </div>
            </ChartCard>

            <ChartCard
              title="Monthly Budget Performance"
              description="Historical planned budget versus actual monthly expenses."
              isEmpty={monthlyTrend.length === 0}
            >
              <ResponsiveContainer width="100%" height={290}>
                <LineChart data={monthlyTrend} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                  <YAxis
                    tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
                    tickFormatter={(v) => formatCurrency(v, currency).replace(/\.00$/, '')}
                    width={82}
                  />
                  <Tooltip
                    formatter={(val, name) => [formatCurrency(val, currency), name]}
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      borderRadius: 8,
                    }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="plannedBudget" name="Planned Budget" stroke="#2563eb" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="actualExpenses" name="Actual Expenses" stroke="#dc2626" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Category Overspending"
              description="Categories exceeding their planned monthly limit and excess amounts."
              isEmpty={overspentCategories.length === 0}
              emptyTitle="No overspent categories"
              emptyDescription="All budgeted categories are currently within their limits."
            >
              <ResponsiveContainer width="100%" height={290}>
                <BarChart data={overspentCategories} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="categoryName" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                  <YAxis
                    tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
                    tickFormatter={(v) => formatCurrency(v, currency).replace(/\.00$/, '')}
                    width={82}
                  />
                  <Tooltip
                    formatter={(val) => [formatCurrency(val, currency), 'Excess Amount']}
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      borderRadius: 8,
                    }}
                  />
                  <Bar dataKey="exceededAmount" name="Overspent By" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Budget Distribution"
              description="Allocation of planned category budgets for the selected month."
              isEmpty={distributionData.length === 0}
            >
              <ResponsiveContainer width="100%" height={290}>
                <PieChart>
                  <Pie
                    data={distributionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={96}
                    paddingAngle={2}
                  >
                    {distributionData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, _name, props) => [
                      `${formatCurrency(val, currency)} (${props?.payload?.pct || 0}%)`,
                      props?.payload?.name,
                    ]}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}

      <BudgetForm
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleCreate}
        categories={categories}
        defaultMonth={month}
        defaultYear={year}
      />
    </div>
  );
}
