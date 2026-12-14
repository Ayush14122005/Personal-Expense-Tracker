import React from 'react';
import { Lightbulb } from 'lucide-react';
import { formatDateTime } from '../utils/formatters';

export default function RecommendationCard({ item }) {
  const sev = item.severity || 'INFO';
  const badgeClass =
    sev === 'EXCEEDED'
      ? 'badge-expense'
      : sev === 'CRITICAL'
      ? 'badge-critical'
      : sev === 'WARNING'
      ? 'badge-warning'
      : sev === 'POSITIVE'
      ? 'badge-income'
      : 'badge-neutral';

  return (
    <div className="entity-card">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="kpi-icon-box">
              <Lightbulb size={17} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{item.title}</div>
              <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
                {item.categoryName} • Generated {formatDateTime(item.generatedAt)}
              </div>
            </div>
          </div>
          <span className={`badge ${badgeClass}`}>{item.supportingValue}</span>
        </div>

        <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)', marginTop: 12 }}>
          {item.explanation}
        </p>

        <div
          style={{
            marginTop: 12,
            padding: 10,
            borderRadius: 'var(--radius-sm)',
            background: 'var(--color-surface-muted)',
            fontSize: '0.83rem',
          }}
        >
          <strong>Suggested Action:</strong> {item.suggestedAction}
        </div>
      </div>

      <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
        Advisory insight based on recorded data — budgets are never altered automatically.
      </div>
    </div>
  );
}
