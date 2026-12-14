import React from 'react';

export default function DateRangeFilter({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}) {
  return (
    <>
      <input
        type="date"
        className="form-control"
        value={startDate}
        onChange={(e) => onStartDateChange(e.target.value)}
        aria-label="Start date"
        title="Start Date"
      />
      <input
        type="date"
        className="form-control"
        value={endDate}
        onChange={(e) => onEndDateChange(e.target.value)}
        aria-label="End date"
        title="End Date"
      />
    </>
  );
}
