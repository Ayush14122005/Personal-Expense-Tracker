import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import { formatMonthLabel } from '../utils/analyticsHelpers';
import BudgetProgressBar from './BudgetProgressBar';

export default function BudgetCard({ budget, onEdit, onDelete }) {
  const ym = `${budget.budgetYear}-${String(budget.budgetMonth).padStart(2, '0')}`;
  const isExceeded = budget.status === 'EXCEEDED';

  return (
    <div className="entity-card">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1rem' }}>{budget.budgetName}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
              {formatMonthLabel(ym)} • {budget.currency}
            </div>
          </div>
          <span className="badge badge-neutral">
            {budget.budgetType === 'OVERALL' ? 'Overall Monthly' : budget.categoryName}
          </span>
        </div>

        <div style={{ marginTop: 14 }}>
          <BudgetProgressBar utilisationPct={budget.utilisationPct} status={budget.status} />
        </div>

        <div
          style={{
            marginTop: 14,
            padding: 12,
            borderRadius: 'var(--radius-sm)',
            background: 'var(--color-surface-muted)',
            display: 'grid',
            gap: 5,
            fontSize: '0.84rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Planned Budget</span>
            <strong>{formatCurrency(budget.budgetAmount, budget.currency)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Actual Expenses</span>
            <strong>{formatCurrency(budget.actualExpenses, budget.currency)}</strong>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              paddingTop: 6,
              borderTop: '1px solid var(--color-border)',
              fontWeight: 700,
              color: isExceeded ? 'var(--color-danger)' : 'var(--color-success)',
            }}
          >
            <span>{isExceeded ? 'Remaining (Exceeded)' : 'Remaining Budget'}</span>
            <span>{formatCurrency(budget.remainingBudget, budget.currency)}</span>
          </div>
          {isExceeded && (
            <div style={{ fontSize: '0.78rem', color: 'var(--color-danger)', fontWeight: 600 }}>
              Exceeded by {formatCurrency(budget.exceededAmount, budget.currency)}
            </div>
          )}
        </div>
      </div>

      {(onEdit || onDelete) && (
        <div className="actions-cell">
          {onEdit && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(budget)}>
              <Pencil size={14} /> Edit
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ color: 'var(--color-danger)' }}
              onClick={() => onDelete(budget)}
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}
