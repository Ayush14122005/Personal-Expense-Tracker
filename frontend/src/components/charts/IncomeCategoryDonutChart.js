import React from 'react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import ChartCard from './ChartCard';
import { formatCurrency } from '../../utils/formatters';

const INCOME_PALETTE = [
  '#16a34a',
  '#0d9488',
  '#2563eb',
  '#0284c7',
  '#65a30d',
  '#ca8a04',
  '#4f46e5',
];

export default function IncomeCategoryDonutChart({
  data = [],
  currency = 'INR',
  loading = false,
  error = '',
  onRetry = null,
}) {
  const incomeRows = data.filter((r) => r.transactionType === 'INCOME' && r.totalAmount > 0);
  const grandTotal = incomeRows.reduce((sum, r) => sum + r.totalAmount, 0);

  const chartData = incomeRows.map((r) => ({
    ...r,
    percentage: grandTotal > 0 ? Number(((r.totalAmount / grandTotal) * 100).toFixed(1)) : 0,
  }));

  return (
    <ChartCard
      title="Income Category Distribution"
      description="Breakdown of incoming funds by category and percentage share."
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={chartData.length === 0}
    >
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            dataKey="totalAmount"
            nameKey="categoryName"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={98}
            paddingAngle={2}
          >
            {chartData.map((entry, idx) => (
              <Cell key={entry.categoryId} fill={INCOME_PALETTE[idx % INCOME_PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, _name, props) => [
              `${formatCurrency(value, currency)} (${props?.payload?.percentage ?? 0}%)`,
              props?.payload?.categoryName || 'Income Source',
            ]}
            contentStyle={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              borderRadius: 8,
            }}
          />
          <Legend
            formatter={(value, entry) =>
              `${value} (${entry?.payload?.percentage ?? 0}%)`
            }
          />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
