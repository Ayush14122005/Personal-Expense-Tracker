import React from 'react';

export default function CategorySelect({
  categories = [],
  value,
  onChange,
  includeAllOption = true,
  allLabel = 'All Categories',
  required = false,
  id,
}) {
  return (
    <select
      id={id}
      className="form-control"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      aria-label={allLabel}
    >
      {includeAllOption && <option value="">{allLabel}</option>}
      {!includeAllOption && <option value="">Select category...</option>}
      {categories.map((c) => (
        <option key={c.categoryId} value={c.categoryId}>
          {c.categoryName} {includeAllOption ? `(${c.categoryType})` : ''}
        </option>
      ))}
    </select>
  );
}
