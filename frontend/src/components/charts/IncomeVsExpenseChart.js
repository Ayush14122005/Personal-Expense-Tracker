import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from './ChartCard';
import { formatCurrency } from '../../utils/formatters';

export default function IncomeVsExpenseChart({
  totalIncome = 0,
  totalExpenses = 0,
  netSavings = 0,
  savingsRate = 0,
  currency = 'INR',
  loading = false,
  error = '',
  onRetry = null,
}) {
  const hasData = totalIncome > 0 || totalExpenses > 0;
  const chartData = [
    { name: 'Total Income', amount: totalIncome, fill: '#16a34a' },
    { name: 'Total Expenses', amount: totalExpenses, fill: '#dc2626' },
    { name: 'Net Savings', amount: netSavings, fill: netSavings >= 0 ? '#2563eb' : '#d97706' },
  ];

  return (
    <ChartCard
      title="Income vs Expense Distribution"
      description="Direct comparison of total inflows, outflows, and resulting net savings."
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={!hasData}
      footer={
        <>
          <span className="chart-stat-pill">
            Difference (Net):{' '}
            <strong
              style={{
                color: netSavings >= 0 ? 'var(--color-success)' : 'var(--color-danger)',
              }}
            >
              {formatCurrency(netSavings, currency)}
            </strong>
          </span>
          <span className="chart-stat-pill">
            Savings Rate:{' '}
            <strong>{totalIncome > 0 ? `${savingsRate}%` : 'N/A (zero income)'}</strong>
          </span>
        </>
      }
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
          <ReferenceLine y={0} stroke="var(--color-text-muted)" />
          <Tooltip
            formatter={(value) => [formatCurrency(value, currency), 'Amount']}
            contentStyle={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              borderRadius: 8,
            }}
          />
          <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
