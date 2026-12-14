import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from './ChartCard';
import { formatCurrency } from '../../utils/formatters';
import { formatMonthLabel } from '../../utils/analyticsHelpers';

export default function DailySpendingTrendChart({
  days = [],
  stats = null,
  currency = 'INR',
  selectedMonth = '',
  availableMonths = [],
  onMonthChange = null,
  loading = false,
  error = '',
  onRetry = null,
}) {
  const chartData = days
    .filter((d) => d.currency === currency)
    .map((d) => ({
      ...d,
      shortDay: d.dayDate.slice(5),
    }));

  return (
    <ChartCard
      title="Daily Spending Trend"
      description="Day-by-day expense pattern for the selected month."
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={chartData.length === 0}
      actions={
        onMonthChange && availableMonths.length > 0 ? (
          <select
            className="form-control"
            style={{ width: 145, padding: '5px 10px' }}
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            aria-label="Select month for daily spending"
          >
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>
                {formatMonthLabel(ym)}
              </option>
            ))}
          </select>
        ) : null
      }
      footer={
        stats ? (
          <>
            <span className="chart-stat-pill">
              Highest:{' '}
              <strong style={{ color: 'var(--color-danger)' }}>
                {stats.highestSpendingDay
                  ? `${stats.highestSpendingDay.dayDate} (${formatCurrency(
                      stats.highestSpendingDay.amount,
                      currency
                    )})`
                  : '—'}
              </strong>
            </span>
            <span className="chart-stat-pill">
              Lowest:{' '}
              <strong style={{ color: 'var(--color-success)' }}>
                {stats.lowestSpendingDay
                  ? `${stats.lowestSpendingDay.dayDate} (${formatCurrency(
                      stats.lowestSpendingDay.amount,
                      currency
                    )})`
                  : '—'}
              </strong>
            </span>
            <span className="chart-stat-pill">
              Avg Daily Spend:{' '}
              <strong>{formatCurrency(stats.averageDailySpending || 0, currency)}</strong>
            </span>
          </>
        ) : null
      }
    >
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="shortDay" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
          <YAxis
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
            tickFormatter={(v) => formatCurrency(v, currency).replace(/\.00$/, '')}
            width={85}
          />
          <Tooltip
            labelFormatter={(label, payload) => payload?.[0]?.payload?.dayDate || label}
            formatter={(value) => [formatCurrency(value, currency), 'Daily Expense']}
            contentStyle={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              borderRadius: 8,
            }}
          />
          <Line
            type="monotone"
            dataKey="totalExpenses"
            name="Daily Expenses"
            stroke="#dc2626"
            strokeWidth={2.5}
            dot={{ r: 3.5 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
