import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Calendar,
  Flame,
  Repeat,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { fetchSpendingAnalysis } from '../services/intelligenceService';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import { formatMonthLabel } from '../utils/analyticsHelpers';
import PageHeader from '../components/PageHeader';
import SummaryCard from '../components/SummaryCard';
import CurrencySelect from '../components/CurrencySelect';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';

export default function SpendingAnalysisPage() {
  const [currency, setCurrency] = useState('INR');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalysis = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchSpendingAnalysis({ currency });
      setAnalysis(data);
    } catch (err) {
      setError(err.message || 'Failed to compute spending analysis.');
    } finally {
      setLoading(false);
    }
  }, [currency]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis]);

  return (
    <div>
      <PageHeader
        title="Intelligent Spending Analysis"
        subtitle="Statistical analysis of historical expenses, trends, account patterns, and variance outliers."
        actions={
          <div style={{ width: 100 }}>
            <CurrencySelect value={currency} onChange={setCurrency} />
          </div>
        }
      />

      <ErrorState message={error} onRetry={loadAnalysis} onDismiss={() => setError('')} />

      {loading ? (
        <div className="card">
          <LoadingSkeleton rows={6} columns={4} />
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <SummaryCard
              label="Highest Expense Category"
              value={analysis?.highestExpenseCategory?.categoryName || '—'}
              hint={
                analysis?.highestExpenseCategory
                  ? formatCurrency(analysis.highestExpenseCategory.totalAmount, currency)
                  : 'No expenses yet'
              }
              variant="expense"
              icon={Flame}
            />
            <SummaryCard
              label="Most Frequent Category"
              value={analysis?.mostFrequentExpenseCategory?.categoryName || '—'}
              hint={
                analysis?.mostFrequentExpenseCategory
                  ? `${analysis.mostFrequentExpenseCategory.transactionCount} transactions`
                  : 'No expenses yet'
              }
              icon={Repeat}
            />
            <SummaryCard
              label={`Avg Monthly Expenses (${currency})`}
              value={formatCurrency(analysis?.averageMonthlyExpenses || 0, currency)}
              icon={Activity}
            />
            <SummaryCard
              label="Most Expensive Month"
              value={
                analysis?.mostExpensiveMonth
                  ? formatMonthLabel(analysis.mostExpensiveMonth.yearMonth)
                  : '—'
              }
              hint={
                analysis?.mostExpensiveMonth
                  ? formatCurrency(analysis.mostExpensiveMonth.totalExpenses, currency)
                  : ''
              }
              variant="expense"
              icon={Calendar}
            />
            <SummaryCard
              label="Most Economical Month"
              value={
                analysis?.mostEconomicalMonth
                  ? formatMonthLabel(analysis.mostEconomicalMonth.yearMonth)
                  : '—'
              }
              hint={
                analysis?.mostEconomicalMonth
                  ? formatCurrency(analysis.mostEconomicalMonth.totalExpenses, currency)
                  : ''
              }
              variant="income"
              icon={Award}
            />
          </div>

          <div className="charts-grid">
            <div className="card">
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                <TrendingUp size={18} color="var(--color-danger)" /> Categories with Increasing Spending
              </h2>
              {!analysis?.increasingCategories?.length ? (
                <EmptyState
                  title="No increasing categories detected"
                  description="Requires at least two months of expense records."
                />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Prior</th>
                        <th>Latest</th>
                        <th>Increase</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analysis.increasingCategories.map((c) => (
                        <tr key={c.categoryId}>
                          <td style={{ fontWeight: 600 }}>{c.categoryName}</td>
                          <td>{formatCurrency(c.previousSpend, currency)}</td>
                          <td>{formatCurrency(c.currentSpend, currency)}</td>
                          <td style={{ color: 'var(--color-danger)', fontWeight: 600 }}>
                            +{formatCurrency(c.diffAmount, currency)}
                            {c.pctChange !== null ? ` (+${c.pctChange}%)` : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                <TrendingDown size={18} color="var(--color-success)" /> Categories with Decreasing Spending
              </h2>
              {!analysis?.decreasingCategories?.length ? (
                <EmptyState
                  title="No decreasing categories detected"
                  description="Requires at least two months of expense records."
                />
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Prior</th>
                        <th>Latest</th>
                        <th>Reduction</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analysis.decreasingCategories.map((c) => (
                        <tr key={c.categoryId}>
                          <td style={{ fontWeight: 600 }}>{c.categoryName}</td>
                          <td>{formatCurrency(c.previousSpend, currency)}</td>
                          <td>{formatCurrency(c.currentSpend, currency)}</td>
                          <td style={{ color: 'var(--color-success)', fontWeight: 600 }}>
                            {formatCurrency(c.diffAmount, currency)}
                            {c.pctChange !== null ? ` (${c.pctChange}%)` : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 4 }}>
              Statistical Unusual Spending Detection
            </h2>
            <p className="page-subtitle" style={{ marginBottom: 14 }}>
              {analysis?.methodology?.unusualCategoryRule} {analysis?.methodology?.unusualTransactionRule}
            </p>

            {!analysis?.unusualCategorySpending?.length &&
            !analysis?.unusuallyLargeTransactions?.length ? (
              <EmptyState
                title="No unusual statistical outliers detected"
                description="Spending aligns with historical mean + 2 standard deviations (or fewer than 3 historical months exist)."
              />
            ) : (
              <div style={{ display: 'grid', gap: 16 }}>
                {analysis.unusualCategorySpending?.length > 0 && (
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Month</th>
                          <th>Current Spend</th>
                          <th>Historical Mean</th>
                          <th>Threshold (Mean + 2σ)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analysis.unusualCategorySpending.map((u) => (
                          <tr key={u.categoryId}>
                            <td style={{ fontWeight: 600 }}>{u.categoryName}</td>
                            <td>{formatMonthLabel(u.month)}</td>
                            <td style={{ color: 'var(--color-danger)', fontWeight: 700 }}>
                              {formatCurrency(u.currentSpend, currency)}
                            </td>
                            <td>{formatCurrency(u.historicalMean, currency)}</td>
                            <td>{formatCurrency(u.threshold, currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {analysis.unusuallyLargeTransactions?.length > 0 && (
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Description</th>
                          <th>Category</th>
                          <th>Amount</th>
                          <th>Mean + 2σ Threshold</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analysis.unusuallyLargeTransactions.map((tx) => (
                          <tr key={tx.transactionId}>
                            <td>{formatDateTime(tx.transactionDate)}</td>
                            <td style={{ fontWeight: 600 }}>{tx.description}</td>
                            <td>{tx.categoryName}</td>
                            <td style={{ color: 'var(--color-danger)', fontWeight: 700 }}>
                              {formatCurrency(tx.amount, currency)}
                            </td>
                            <td>{formatCurrency(tx.threshold, currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
