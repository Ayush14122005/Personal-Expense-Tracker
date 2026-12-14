import React from 'react';

export default function AccountSelect({
  accounts = [],
  value,
  onChange,
  includeAllOption = true,
  allLabel = 'All Accounts',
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
      {!includeAllOption && <option value="">Select account...</option>}
      {accounts.map((a) => (
        <option key={a.accountId} value={a.accountId}>
          {a.accountName} ({a.currency})
        </option>
      ))}
    </select>
  );
}
