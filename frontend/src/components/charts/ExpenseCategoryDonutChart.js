import React from 'react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import ChartCard from './ChartCard';
import { formatCurrency } from '../../utils/formatters';

const PALETTE = [
  '#2563eb',
  '#0f766e',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#65a30d',
  '#475569',
];

export default function ExpenseCategoryDonutChart({
  data = [],
  currency = 'INR',
  selectedCategoryId = '',
  onSelectCategory = null,
  loading = false,
  error = '',
  onRetry = null,
}) {
  const expenseRows = data.filter((r) => r.transactionType === 'EXPENSE' && r.totalAmount > 0);
  const grandTotal = expenseRows.reduce((sum, r) => sum + r.totalAmount, 0);

  const chartData = expenseRows.map((r) => ({
    ...r,
    percentage: grandTotal > 0 ? Number(((r.totalAmount / grandTotal) * 100).toFixed(1)) : 0,
  }));

  return (
    <ChartCard
      title="Expense Category Distribution"
      description="Share of spending across categories. Click a slice to filter."
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={chartData.length === 0}
      actions={
        selectedCategoryId && onSelectCategory ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onSelectCategory('')}
          >
            Clear Category Filter
          </button>
        ) : null
      }
    >
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            dataKey="totalAmount"
            nameKey="categoryName"
            cx="50%"
            cy="50%"
            innerRadius={62}
            outerRadius={100}
            paddingAngle={2}
            onClick={(entry) => {
              if (onSelectCategory && entry?.categoryId) {
                const next =
                  String(selectedCategoryId) === String(entry.categoryId)
                    ? ''
                    : String(entry.categoryId);
                onSelectCategory(next);
              }
            }}
            style={{ cursor: onSelectCategory ? 'pointer' : 'default' }}
          >
            {chartData.map((entry, idx) => {
              const isSelected =
                !selectedCategoryId || String(selectedCategoryId) === String(entry.categoryId);
              return (
                <Cell
                  key={entry.categoryId}
                  fill={PALETTE[idx % PALETTE.length]}
                  fillOpacity={isSelected ? 1 : 0.3}
                />
              );
            })}
          </Pie>
          <Tooltip
            formatter={(value, _name, props) => [
              `${formatCurrency(value, currency)} (${props?.payload?.percentage ?? 0}%)`,
              props?.payload?.categoryName || 'Category',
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
