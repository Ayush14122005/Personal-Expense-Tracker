import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from './ChartCard';
import { formatCurrency } from '../../utils/formatters';

export default function CategoryComparisonBarChart({
  data = [],
  currency = 'INR',
  loading = false,
  error = '',
  onRetry = null,
}) {
  const [sortOrder, setSortOrder] = useState('desc');

  const expenseRows = data.filter((r) => r.transactionType === 'EXPENSE' && r.totalAmount > 0);
  const maxAmount = expenseRows.reduce((m, r) => Math.max(m, r.totalAmount), 0);

  const sorted = [...expenseRows].sort((a, b) =>
    sortOrder === 'desc' ? b.totalAmount - a.totalAmount : a.totalAmount - b.totalAmount
  );

  const topCategory = expenseRows.find((r) => r.totalAmount === maxAmount);

  return (
    <ChartCard
      title="Expense Category Comparison"
      description="Horizontal ranking of spending across expense categories."
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={sorted.length === 0}
      actions={
        <select
          className="form-control"
          style={{ width: 155, padding: '5px 10px' }}
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          aria-label="Sort categories"
        >
          <option value="desc">Highest Spending First</option>
          <option value="asc">Lowest Spending First</option>
        </select>
      }
      footer={
        topCategory ? (
          <span className="chart-stat-pill">
            Largest Category:{' '}
            <strong style={{ color: 'var(--color-danger)' }}>
              {topCategory.categoryName} ({formatCurrency(topCategory.totalAmount, currency)})
            </strong>
          </span>
        ) : null
      }
    >
      <ResponsiveContainer width="100%" height={Math.max(290, sorted.length * 36)}>
        <BarChart
          data={sorted}
          layout="vertical"
          margin={{ top: 8, right: 20, left: 20, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis
            type="number"
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
            tickFormatter={(v) => formatCurrency(v, currency).replace(/\.00$/, '')}
          />
          <YAxis
            type="category"
            dataKey="categoryName"
            width={125}
            tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }}
          />
          <Tooltip
            formatter={(value) => [formatCurrency(value, currency), 'Total Spend']}
            contentStyle={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              borderRadius: 8,
            }}
          />
          <Bar dataKey="totalAmount" name="Spending" radius={[0, 4, 4, 0]}>
            {sorted.map((entry) => (
              <Cell
                key={entry.categoryId}
                fill={entry.totalAmount === maxAmount ? '#dc2626' : '#2563eb'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
