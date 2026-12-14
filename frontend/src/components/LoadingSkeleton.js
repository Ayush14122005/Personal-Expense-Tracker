import React from 'react';

export default function LoadingSkeleton({ rows = 5, columns = 5 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '8px 0' }} role="status" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gap: 12,
          }}
        >
          {Array.from({ length: columns }).map((__, colIdx) => (
            <div key={colIdx} className="skeleton-line" />
          ))}
        </div>
      ))}
    </div>
  );
}
