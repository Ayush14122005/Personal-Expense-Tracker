const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatMonthLabel(yearMonth) {
  if (!yearMonth || !String(yearMonth).includes('-')) return String(yearMonth || '');
  const [y, m] = String(yearMonth).split('-');
  const idx = Number(m) - 1;
  return `${MONTH_SHORT[idx] || m} ${y}`;
}

function toIsoDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getPeriodAndPreviousRange(periodKey, customStart = '', customEnd = '') {
  const now = new Date();

  if (periodKey === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    return {
      current: { startDate: toIsoDate(start), endDate: toIsoDate(end), label: 'This Month' },
      previous: { startDate: toIsoDate(prevStart), endDate: toIsoDate(prevEnd), label: 'Last Month' },
    };
  }

  if (periodKey === 'last_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const prevEnd = new Date(now.getFullYear(), now.getMonth() - 1, 0);
    return {
      current: { startDate: toIsoDate(start), endDate: toIsoDate(end), label: 'Last Month' },
      previous: { startDate: toIsoDate(prevStart), endDate: toIsoDate(prevEnd), label: '2 Months Ago' },
    };
  }

  if (periodKey === 'last_3_months') {
    const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const prevEnd = new Date(now.getFullYear(), now.getMonth() - 2, 0);
    return {
      current: { startDate: toIsoDate(start), endDate: toIsoDate(end), label: 'Last 3 Months' },
      previous: { startDate: toIsoDate(prevStart), endDate: toIsoDate(prevEnd), label: 'Prior 3 Months' },
    };
  }

  if (periodKey === 'this_year') {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    const prevStart = new Date(now.getFullYear() - 1, 0, 1);
    const prevEnd = new Date(now.getFullYear() - 1, 11, 31);
    return {
      current: { startDate: toIsoDate(start), endDate: toIsoDate(end), label: 'This Year' },
      previous: { startDate: toIsoDate(prevStart), endDate: toIsoDate(prevEnd), label: 'Last Year' },
    };
  }

  if (periodKey === 'custom' && customStart && customEnd) {
    const s = new Date(customStart);
    const e = new Date(customEnd);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && s <= e) {
      const spanDays = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
      const prevEnd = new Date(s);
      prevEnd.setDate(prevEnd.getDate() - 1);
      const prevStart = new Date(prevEnd);
      prevStart.setDate(prevStart.getDate() - (spanDays - 1));
      return {
        current: { startDate: customStart, endDate: customEnd, label: `${customStart} to ${customEnd}` },
        previous: { startDate: toIsoDate(prevStart), endDate: toIsoDate(prevEnd), label: 'Previous Period' },
      };
    }
  }

  return {
    current: { startDate: '', endDate: '', label: 'All Time' },
    previous: null,
  };
}

/**
 * Safely computes percentage change against a previous baseline.
 * Never returns misleading percentages when previousValue is 0, null, or undefined.
 */
export function computePercentageChange(currentVal, previousVal, { lowerIsBetter = false } = {}) {
  if (
    previousVal === null ||
    previousVal === undefined ||
    !Number.isFinite(Number(previousVal)) ||
    Number(previousVal) === 0
  ) {
    return { available: false, pct: null, sentiment: 'neutral', text: 'No prior baseline' };
  }

  const curr = Number(currentVal || 0);
  const prev = Number(previousVal);
  const rawPct = ((curr - prev) / Math.abs(prev)) * 100;
  const rounded = Number(rawPct.toFixed(1));
  const sign = rounded > 0 ? '+' : '';

  let sentiment = 'neutral';
  if (rounded > 0) sentiment = lowerIsBetter ? 'negative' : 'positive';
  if (rounded < 0) sentiment = lowerIsBetter ? 'positive' : 'negative';

  return {
    available: true,
    pct: rounded,
    sentiment,
    text: `${sign}${rounded}% vs prior period`,
  };
}
