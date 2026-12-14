import React from 'react';
import { History, Pencil, PlusCircle, Target, Trash2 } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import GoalProgress from './GoalProgress';

export default function FinancialGoalCard({
  goal,
  onAddContribution,
  onViewHistory,
  onEdit,
  onDelete,
}) {
  return (
    <div className="entity-card">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="kpi-icon-box">
              <Target size={17} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{goal.goalName}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                {goal.estimatedStatus}
                {goal.targetDate
                  ? ` • Target ${new Date(goal.targetDate).toLocaleDateString('en-IN')}`
                  : ''}
              </div>
            </div>
          </div>
          <span className="badge badge-neutral">{goal.currency}</span>
        </div>

        {goal.goalDescription && (
          <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', marginTop: 10 }}>
            {goal.goalDescription}
          </p>
        )}

        <div style={{ marginTop: 14 }}>
          <GoalProgress progressPct={goal.progressPct} status={goal.goalStatus} />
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
            <span style={{ color: 'var(--color-text-muted)' }}>Saved</span>
            <strong style={{ color: 'var(--color-success)' }}>
              {formatCurrency(goal.currentSavedAmount, goal.currency)}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Target</span>
            <strong>{formatCurrency(goal.targetAmount, goal.currency)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--color-border)', paddingTop: 6 }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Remaining</span>
            <strong>{formatCurrency(Math.max(0, goal.remainingAmount), goal.currency)}</strong>
          </div>
        </div>
      </div>

      <div className="actions-cell" style={{ flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onAddContribution(goal)}
        >
          <PlusCircle size={14} /> Add Savings
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onViewHistory(goal)}
        >
          <History size={14} /> History ({goal.contributionCount})
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(goal)}>
          <Pencil size={14} />
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ color: 'var(--color-danger)' }}
          onClick={() => onDelete(goal)}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}
