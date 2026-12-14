import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

export default function SummaryCard({
  label,
  value,
  hint,
  delta = null,
  variant = 'default',
  icon: Icon = null,
}) {
  return (
    <div className="kpi-card">
      <div className="kpi-card-top">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <div className={`kpi-icon-box ${variant !== 'default' ? variant : ''}`}>
            <Icon size={17} />
          </div>
        )}
      </div>
      <div className={`kpi-value ${variant !== 'default' ? variant : ''}`}>{value}</div>
      {delta && (
        <div className={`kpi-delta ${delta.sentiment || 'neutral'}`}>
          {delta.available && delta.pct > 0 && <ArrowUpRight size={14} />}
          {delta.available && delta.pct < 0 && <ArrowDownRight size={14} />}
          <span>{delta.text}</span>
        </div>
      )}
      {hint && <div className="kpi-hint">{hint}</div>}
    </div>
  );
}
