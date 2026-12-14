import React from 'react';
import { BellRing, CheckCircle2, Clock } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';

export default function ReminderCard({ reminder, onMarkPaid, onDismiss }) {
  const status = reminder.reminderStatus || 'UPCOMING';
  const badgeClass =
    status === 'OVERDUE'
      ? 'badge-expense'
      : status === 'PAID'
      ? 'badge-income'
      : status === 'DISMISSED'
      ? 'badge-neutral'
      : 'badge-warning';

  return (
    <div className="entity-card">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="kpi-icon-box">
              <BellRing size={17} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{reminder.description}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                {reminder.categoryName} • {reminder.accountName} • {reminder.frequency}
              </div>
            </div>
          </div>
          <span className={`badge ${badgeClass}`}>{status}</span>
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
            <span style={{ color: 'var(--color-text-muted)' }}>Due Amount</span>
            <strong>{formatCurrency(reminder.amount, reminder.currency)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Next Due Date</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Clock size={13} />
              {new Date(reminder.nextExecutionDate).toLocaleDateString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      <div className="actions-cell">
        {status !== 'PAID' && onMarkPaid && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onMarkPaid(reminder)}
          >
            <CheckCircle2 size={14} /> Mark Paid
          </button>
        )}
        {status !== 'DISMISSED' && onDismiss && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onDismiss(reminder)}
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
