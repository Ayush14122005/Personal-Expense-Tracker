import React from 'react';

export default function GoalProgress({ progressPct = 0, status = 'ACTIVE' }) {
  const clamped = Math.min(Math.max(Number(progressPct || 0), 0), 100);
  const fillClass = status === 'COMPLETED' ? 'safe' : clamped >= 75 ? 'safe' : 'warning';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
        <span style={{ fontWeight: 600 }}>{progressPct}% funded</span>
        <span className={`badge ${status === 'COMPLETED' ? 'badge-income' : 'badge-neutral'}`}>
          {status}
        </span>
      </div>
      <div className="progress-track">
        <div
          className={`progress-fill ${fillClass}`}
          style={{ width: `${clamped}%`, background: status === 'COMPLETED' ? 'var(--color-success)' : 'var(--color-primary)' }}
        />
      </div>
    </div>
  );
}
