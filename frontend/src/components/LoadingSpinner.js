import React from 'react';

export default function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="loading-box" role="status">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}
