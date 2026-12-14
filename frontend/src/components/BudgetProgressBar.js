import React from 'react';

export function getStatusBadgeClass(status) {
  if (status === 'EXCEEDED') return 'badge-expense';
  if (status === 'CRITICAL') return 'badge-critical';
  if (status === 'WARNING') return 'badge-warning';
  return 'badge-income';
}

export default function BudgetProgressBar({
  utilisationPct = 0,
  status = 'SAFE',
  label = null,
}) {
  const clamped = Math.min(Math.max(Number(utilisationPct || 0), 0), 100);
  const fillClass = String(status || 'SAFE').toLowerCase();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
        <span style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>
          {label || `${utilisationPct}% used`}
        </span>
        <span className={`badge ${getStatusBadgeClass(status)}`}>{status}</span>
      </div>
      <div className="progress-track" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
        <div className={`progress-fill ${fillClass}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}
