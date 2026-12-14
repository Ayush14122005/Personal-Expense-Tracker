import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePercentageChange,
  formatMonthLabel,
  getPeriodAndPreviousRange,
} from './analyticsHelpers.js';

test('formatMonthLabel formats YYYY-MM cleanly', () => {
  assert.equal(formatMonthLabel('2022-02'), 'Feb 2022');
  assert.equal(formatMonthLabel('2021-12'), 'Dec 2021');
});

test('computePercentageChange avoids misleading ratios on zero or missing baseline', () => {
  const zeroBase = computePercentageChange(500, 0);
  assert.equal(zeroBase.available, false);
  assert.equal(zeroBase.pct, null);
  assert.equal(zeroBase.text, 'No prior baseline');

  const nullBase = computePercentageChange(500, null);
  assert.equal(nullBase.available, false);

  const up = computePercentageChange(150, 100);
  assert.equal(up.available, true);
  assert.equal(up.pct, 50);
  assert.equal(up.sentiment, 'positive');

  const expenseDown = computePercentageChange(80, 100, { lowerIsBetter: true });
  assert.equal(expenseDown.pct, -20);
  assert.equal(expenseDown.sentiment, 'positive');
});

test('getPeriodAndPreviousRange computes matching previous windows for bounded periods', () => {
  const allTime = getPeriodAndPreviousRange('all_time');
  assert.equal(allTime.previous, null);

  const custom = getPeriodAndPreviousRange('custom', '2022-02-01', '2022-02-10');
  assert.equal(custom.current.startDate, '2022-02-01');
  assert.equal(custom.previous.startDate, '2022-01-22');
  assert.equal(custom.previous.endDate, '2022-01-31');
});
