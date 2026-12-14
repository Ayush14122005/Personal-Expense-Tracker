import React from 'react';
import { AlertTriangle, Check, Info, ShieldAlert } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export default function SpendingAlert({ alert, onMarkRead }) {
  const sev = alert.severity || 'INFO';
  const Icon =
    sev === 'EXCEEDED' || sev === 'CRITICAL'
      ? ShieldAlert
      : sev === 'WARNING'
      ? AlertTriangle
      : Info;

  const badgeClass =
    sev === 'EXCEEDED'
      ? 'badge-expense'
      : sev === 'CRITICAL'
      ? 'badge-critical'
      : sev === 'WARNING'
      ? 'badge-warning'
      : 'badge-neutral';

  return (
    <div
      className="card"
      style={{
        padding: 16,
        borderLeft: `4px solid ${
          sev === 'EXCEEDED'
            ? 'var(--color-danger)'
            : sev === 'CRITICAL'
            ? '#ea580c'
            : sev === 'WARNING'
            ? 'var(--color-warning)'
            : 'var(--color-primary)'
        }`,
        opacity: alert.isRead ? 0.78 : 1,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <Icon size={19} style={{ marginTop: 2, flexShrink: 0 }} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.96rem' }}>{alert.alertTitle}</strong>
              <span className={`badge ${badgeClass}`}>{alert.alertType}</span>
              {!alert.isRead && <span className="badge badge-income">Unread</span>}
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)', marginTop: 4 }}>
              {alert.description}
            </p>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: 6, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              {alert.categoryName && <span>Category: {alert.categoryName}</span>}
              {alert.budgetAmount > 0 && (
                <span>
                  Current: {formatCurrency(alert.currentSpending, alert.currency)} /{' '}
                  {formatCurrency(alert.budgetAmount, alert.currency)}
                </span>
              )}
              <span>{formatDateTime(alert.createdAt)}</span>
            </div>
          </div>
        </div>

        {!alert.isRead && onMarkRead && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onMarkRead(alert.alertId)}
          >
            <Check size={14} /> Mark Read
          </button>
        )}
      </div>
    </div>
  );
}
