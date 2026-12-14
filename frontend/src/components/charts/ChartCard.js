import React from 'react';
import LoadingSkeleton from '../LoadingSkeleton';
import EmptyState from '../EmptyState';
import ErrorState from '../ErrorState';

export default function ChartCard({
  title,
  description,
  actions = null,
  loading = false,
  error = '',
  isEmpty = false,
  emptyTitle = 'No data available for this chart',
  emptyDescription = 'Adjust your filters or record transactions to see insights.',
  onRetry = null,
  footer = null,
  children,
}) {
  return (
    <section className="card chart-card">
      <div className="chart-header">
        <div>
          <h3 className="chart-title">{title}</h3>
          {description && <p className="chart-description">{description}</p>}
        </div>
        {actions && <div className="chart-actions">{actions}</div>}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : loading ? (
        <LoadingSkeleton rows={6} columns={3} />
      ) : isEmpty ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="chart-body">{children}</div>
      )}

      {footer && !loading && !error && !isEmpty && (
        <div className="chart-footer">{footer}</div>
      )}
    </section>
  );
}
