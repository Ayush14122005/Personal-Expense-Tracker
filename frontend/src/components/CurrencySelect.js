import React from 'react';

export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

export default function CurrencySelect({
  value,
  onChange,
  includeAllOption = false,
  allLabel = 'All Currencies',
  id,
}) {
  return (
    <select
      id={id}
      className="form-control"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={allLabel}
    >
      {includeAllOption && <option value="">{allLabel}</option>}
      {SUPPORTED_CURRENCIES.map((curr) => (
        <option key={curr} value={curr}>
          {curr}
        </option>
      ))}
    </select>
  );
}
