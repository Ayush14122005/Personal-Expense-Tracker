import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from './ChartCard';
import { formatCurrency } from '../../utils/formatters';
import { formatMonthLabel } from '../../utils/analyticsHelpers';

export default function MonthlySavingsTrendChart({
  data = [],
  currency = 'INR',
  loading = false,
  error = '',
  onRetry = null,
}) {
  const chartData = [...data]
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth))
    .map((row) => ({
      ...row,
      label: formatMonthLabel(row.yearMonth),
    }));

  const positiveMonths = chartData.filter((d) => d.netSavings >= 0).length;
  const negativeMonths = chartData.length - positiveMonths;

  return (
    <ChartCard
      title="Monthly Savings Trend"
      description="Monthly net savings progression above and below the zero break-even line."
      loading={loading}
      error={error}
      onRetry={onRetry}
      isEmpty={chartData.length === 0}
      footer={
        <>
          <span className="chart-stat-pill">
            Surplus months: <strong style={{ color: 'var(--color-success)' }}>{positiveMonths}</strong>
          </span>
          <span className="chart-stat-pill">
            Deficit months: <strong style={{ color: 'var(--color-danger)' }}>{negativeMonths}</strong>
          </span>
        </>
      }
    >
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
          <YAxis
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
            tickFormatter={(v) => formatCurrency(v, currency).replace(/\.00$/, '')}
            width={85}
          />
          <ReferenceLine y={0} stroke="var(--color-text-muted)" strokeDasharray="4 4" />
          <Tooltip
            formatter={(value) => [formatCurrency(value, currency), 'Net Savings']}
            contentStyle={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              borderRadius: 8,
            }}
          />
          <Area
            type="monotone"
            dataKey="netSavings"
            name="Net Savings"
            stroke="#2563eb"
            fill="#2563eb"
            fillOpacity={0.18}
            strokeWidth={2.5}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
