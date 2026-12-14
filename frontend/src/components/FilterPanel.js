import React from 'react';
import { RotateCcw } from 'lucide-react';

export default function FilterPanel({ children, onReset }) {
  return (
    <div className="filters-bar">
      {children}
      {onReset && (
        <button type="button" className="btn btn-secondary" onClick={onReset}>
          <RotateCcw size={15} /> Clear Filters
        </button>
      )}
    </div>
  );
}
