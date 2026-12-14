import React from 'react';
import { Inbox } from 'lucide-react';

export default function EmptyState({ title = 'No records found', description, action }) {
  return (
    <div className="empty-box">
      <Inbox size={36} strokeWidth={1.5} />
      <h3 style={{ color: 'var(--text-primary)', fontSize: '1.05rem' }}>{title}</h3>
      {description && <p style={{ maxWidth: 420 }}>{description}</p>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}
