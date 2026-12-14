import React from 'react';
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
import ChartCard from './charts/ChartCard';
import { formatCurrency } from '../utils/formatters';

export default function BudgetComparisonChart({
  budgets = [],
  currency = 'INR',
  title = 'Budget vs Actual Expense',
  description = 'Category-wise planned budget compared with actual expenses.',
  loading = false,
  error = '',
  onRetry = null,
}) {
  const chartData = budgets
    .filter((b) => b.budgetType === 'CATEGORY')
    .map((b) => ({
      name: b.categoryName,
      budgetAmount: b.budgetAmount,
      actualExpenses: b.actualExpenses,
    }));

  return (
    <ChartCard
      title={title}
      description={description}
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={chartData.length === 0}
      emptyTitle="No category budgets for this period"
      emptyDescription="Create category budgets to compare planned limits against actual expenses."
    >
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="name" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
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
          <Bar dataKey="budgetAmount" name="Planned Budget" fill="#2563eb" radius={[4, 4, 0, 0]} />
          <Bar dataKey="actualExpenses" name="Actual Expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
