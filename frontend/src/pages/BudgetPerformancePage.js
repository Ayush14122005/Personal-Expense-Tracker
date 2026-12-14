import React, { useCallback, useEffect, useState } from 'react';
import { Award, AlertTriangle, TrendingDown } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchBudgetPerformance } from '../services/budgetService';
import { formatCurrency } from '../utils/formatters';
import { formatMonthLabel } from '../utils/analyticsHelpers';
import PageHeader from '../components/PageHeader';
import BudgetSubnav from '../components/BudgetSubnav';
import SummaryCard from '../components/SummaryCard';
import CurrencySelect from '../components/CurrencySelect';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import ChartCard from '../components/charts/ChartCard';
import { getStatusBadgeClass } from '../components/BudgetProgressBar';

export default function BudgetPerformancePage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [currency, setCurrency] = useState('INR');
  const [perf, setPerf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPerf = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchBudgetPerformance({ month, year, currency });
      setPerf(data);
    } catch (err) {
      setError(err.message || 'Failed to load budget performance.');
    } finally {
      setLoading(false);
    }
  }, [month, year, currency]);

  useEffect(() => {
    loadPerf();
  }, [loadPerf]);

  const trendData = (perf?.historicalTrend || []).map((t) => ({
    ...t,
    label: formatMonthLabel(t.yearMonth),
  }));

  return (
    <div>
      <PageHeader
        title="Budget Performance"
        subtitle="Month-over-month budget vs actual expense control and category rankings."
        actions={
          <>
            <select
              className="form-control"
              style={{ width: 135 }}
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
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
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            />
            <div style={{ width: 95 }}>
              <CurrencySelect value={currency} onChange={setCurrency} />
            </div>
          </>
        }
      />

      <BudgetSubnav />
      <ErrorState message={error} onRetry={loadPerf} onDismiss={() => setError('')} />

      {loading ? (
        <div className="card">
          <LoadingSkeleton rows={6} columns={4} />
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <SummaryCard
              label="Highest Overspending Category"
              value={perf?.highestOverspendingCategory?.categoryName || 'None'}
              hint={
                perf?.highestOverspendingCategory
                  ? `Exceeded by ${formatCurrency(
                      perf.highestOverspendingCategory.actualExpenses -
                        perf.highestOverspendingCategory.budgetAmount,
                      currency
                    )}`
                  : 'All budgeted categories within limit'
              }
              variant={perf?.highestOverspendingCategory ? 'expense' : 'income'}
              icon={AlertTriangle}
            />
            <SummaryCard
              label="Best-Performing Category"
              value={perf?.bestPerformingCategory?.categoryName || '—'}
              hint={
                perf?.bestPerformingCategory
                  ? `${perf.bestPerformingCategory.utilisationPct}% utilised`
                  : 'No category budgets set'
              }
              variant="income"
              icon={Award}
            />
            <SummaryCard
              label="Improved Categories vs Prior Month"
              value={String(perf?.improvedCategories?.length || 0)}
              hint={
                perf?.improvedCategories?.length
                  ? perf.improvedCategories.map((c) => c.categoryName).join(', ')
                  : 'No prior month reductions detected'
              }
              icon={TrendingDown}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <ChartCard
              title="Historical Budget vs Actual Utilisation"
              description="Multi-month comparison of planned budget and actual spending."
              isEmpty={trendData.length === 0}
            >
              <ResponsiveContainer width="100%" height={290}>
                <BarChart data={trendData} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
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
                  <Bar dataKey="plannedBudget" name="Planned Budget" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actualExpenses" name="Actual Expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: 12 }}>
              Category Budget Comparison ({month}/{year} vs {perf?.prevMonth}/{perf?.prevYear})
            </h2>

            {!perf?.categoryComparison?.length ? (
              <EmptyState
                title="No category budgets for this period"
                description="Create category budgets in Manage Budgets to see performance comparisons."
              />
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Budget</th>
                      <th>Actual</th>
                      <th>Remaining</th>
                      <th>Utilisation</th>
                      <th>Prior Month Actual</th>
                      <th>MoM Change</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perf.categoryComparison.map((row) => (
                      <tr key={row.categoryId}>
                        <td style={{ fontWeight: 600 }}>{row.categoryName}</td>
                        <td>{formatCurrency(row.budgetAmount, currency)}</td>
                        <td>{formatCurrency(row.actualExpenses, currency)}</td>
                        <td
                          style={{
                            fontWeight: 600,
                            color:
                              row.remainingBudget >= 0
                                ? 'var(--color-success)'
                                : 'var(--color-danger)',
                          }}
                        >
                          {formatCurrency(row.remainingBudget, currency)}
                        </td>
                        <td>{row.utilisationPct}%</td>
                        <td>
                          {row.previousActualExpenses !== null
                            ? formatCurrency(row.previousActualExpenses, currency)
                            : 'No prior budget'}
                        </td>
                        <td>
                          {row.spendingDiffAmount === null
                            ? '—'
                            : `${row.spendingDiffAmount >= 0 ? '+' : ''}${formatCurrency(
                                row.spendingDiffAmount,
                                currency
                              )}${row.spendingDiffPct !== null ? ` (${row.spendingDiffPct}%)` : ''}`}
                        </td>
                        <td>
                          <span className={`badge ${getStatusBadgeClass(row.status)}`}>
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
