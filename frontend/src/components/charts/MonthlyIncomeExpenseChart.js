import React from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from './ChartCard';
import { formatCurrency } from '../../utils/formatters';
import { formatMonthLabel } from '../../utils/analyticsHelpers';

export default function MonthlyIncomeExpenseChart({
  data = [],
  currency = 'INR',
  selectedMonth = '',
  onSelectMonth = null,
  loading = false,
  error = '',
  onRetry = null,
}) {
  const chartData = [...data]
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth))
    .filter((row) => !selectedMonth || row.yearMonth === selectedMonth)
    .map((row) => ({
      ...row,
      label: formatMonthLabel(row.yearMonth),
    }));

  return (
    <ChartCard
      title="Monthly Income vs Expenses"
      description="Monthly income, expenses, and net savings trajectory."
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={chartData.length === 0}
      actions={
        selectedMonth && onSelectMonth ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onSelectMonth('')}
          >
            Show All Months
          </button>
        ) : null
      }
    >
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart
          data={chartData}
          margin={{ top: 10, right: 16, left: 8, bottom: 8 }}
          onClick={(state) => {
            if (onSelectMonth && state?.activePayload?.[0]?.payload?.yearMonth) {
              const clicked = state.activePayload[0].payload.yearMonth;
              onSelectMonth(selectedMonth === clicked ? '' : clicked);
            }
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
          <YAxis
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
            tickFormatter={(v) => formatCurrency(v, currency).replace(/\.00$/, '')}
            width={85}
          />
          <Tooltip
            formatter={(value, name) => [formatCurrency(value, currency), name]}
            contentStyle={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              borderRadius: 8,
            }}
          />
          <Legend />
          <Bar dataKey="totalIncome" name="Income" fill="#16a34a" radius={[4, 4, 0, 0]} />
          <Bar dataKey="totalExpenses" name="Expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
          <Line
            type="monotone"
            dataKey="netSavings"
            name="Net Savings"
            stroke="#2563eb"
            strokeWidth={2.5}
            dot={{ r: 4 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
