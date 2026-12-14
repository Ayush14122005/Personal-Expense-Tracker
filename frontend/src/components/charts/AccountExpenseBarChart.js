import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from './ChartCard';
import { formatCurrency } from '../../utils/formatters';

export default function AccountExpenseBarChart({
  data = [],
  currency = 'INR',
  selectedAccountId = '',
  onSelectAccount = null,
  loading = false,
  error = '',
  onRetry = null,
}) {
  const chartData = data.filter((a) => a.totalExpenses > 0 || a.totalIncome > 0);

  return (
    <ChartCard
      title="Account-Wise Expense Analysis"
      description="Compare expenses across payment accounts. Click a bar to filter by account."
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={chartData.length === 0}
      actions={
        selectedAccountId && onSelectAccount ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onSelectAccount('')}
          >
            Clear Account Filter
          </button>
        ) : null
      }
    >
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="accountName" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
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
          <Bar
            dataKey="totalExpenses"
            name="Expenses"
            radius={[4, 4, 0, 0]}
            onClick={(entry) => {
              if (onSelectAccount && entry?.accountId) {
                const next =
                  String(selectedAccountId) === String(entry.accountId)
                    ? ''
                    : String(entry.accountId);
                onSelectAccount(next);
              }
            }}
            style={{ cursor: onSelectAccount ? 'pointer' : 'default' }}
          >
            {chartData.map((entry) => {
              const active =
                !selectedAccountId || String(selectedAccountId) === String(entry.accountId);
              return (
                <Cell
                  key={entry.accountId}
                  fill="#0f766e"
                  fillOpacity={active ? 1 : 0.35}
                />
              );
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
