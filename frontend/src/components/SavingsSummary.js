import React from 'react';
import { PiggyBank } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import BudgetProgressBar from './BudgetProgressBar';

export default function SavingsSummary({ summary, onEditTarget }) {
  if (!summary) return null;
  const {
    currency,
    totalIncome,
    totalExpenses,
    monthlySavings,
    hasTarget,
    targetAmount,
    targetRemaining,
    achievementPct,
  } = summary;

  const status = !hasTarget
    ? 'SAFE'
    : achievementPct >= 100
    ? 'SAFE'
    : achievementPct >= 50
    ? 'WARNING'
    : 'CRITICAL';

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="page-header" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="kpi-icon-box income">
            <PiggyBank size={18} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Monthly Savings Progress</h2>
            <p className="page-subtitle">
              Monthly Savings = Total Income − Total Expenses (separate from long-term goal allocations).
            </p>
          </div>
        </div>
        {onEditTarget && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onEditTarget}>
            {hasTarget ? 'Update Monthly Target' : 'Set Monthly Target'}
          </button>
        )}
      </div>

      <div className="kpi-grid" style={{ marginBottom: hasTarget ? 16 : 0 }}>
        <div className="kpi-card">
          <div className="kpi-label">Monthly Income</div>
          <div className="kpi-value income">{formatCurrency(totalIncome, currency)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Monthly Expenses</div>
          <div className="kpi-value expense">{formatCurrency(totalExpenses, currency)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Actual Monthly Savings</div>
          <div className={`kpi-value ${monthlySavings >= 0 ? 'income' : 'expense'}`}>
            {formatCurrency(monthlySavings, currency)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Target Remaining</div>
          <div className="kpi-value">
            {hasTarget ? formatCurrency(Math.max(0, targetRemaining), currency) : 'No target set'}
          </div>
        </div>
      </div>

      {hasTarget && (
        <BudgetProgressBar
          utilisationPct={Math.max(0, achievementPct)}
          status={status}
          label={`Target Achievement: ${achievementPct}% (${formatCurrency(
            monthlySavings,
            currency
          )} of ${formatCurrency(targetAmount, currency)})`}
        />
      )}
    </div>
  );
}
