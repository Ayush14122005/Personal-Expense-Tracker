import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useToast } from '../context/ToastContext';
import {
  fetchSavingsHistory,
  fetchSavingsSummary,
  saveSavingsTarget,
} from '../services/savingsService';
import { formatCurrency } from '../utils/formatters';
import { formatMonthLabel } from '../utils/analyticsHelpers';
import PageHeader from '../components/PageHeader';
import CurrencySelect from '../components/CurrencySelect';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import SavingsSummary from '../components/SavingsSummary';
import ChartCard from '../components/charts/ChartCard';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';

export default function SavingsPlannerPage() {
  const { addToast } = useToast();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [currency, setCurrency] = useState('INR');

  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [targetAmount, setTargetAmount] = useState('');
  const [targetNotes, setTargetNotes] = useState('');
  const [savingTarget, setSavingTarget] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, histRes] = await Promise.all([
        fetchSavingsSummary({ month, year, currency }),
        fetchSavingsHistory({ currency }),
      ]);
      setSummary(sumRes);
      setHistory(histRes || []);
    } catch (err) {
      setError(err.message || 'Failed to load savings planner.');
    } finally {
      setLoading(false);
    }
  }, [month, year, currency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openTargetModal = () => {
    setTargetAmount(summary?.targetAmount ? String(summary.targetAmount) : '');
    setTargetNotes(summary?.target?.notes || '');
    setTargetModalOpen(true);
  };

  const handleSaveTarget = async (e) => {
    e.preventDefault();
    if (savingTarget) return;
    const amt = Number(targetAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      addToast('Monthly savings target must be greater than 0.', 'error');
      return;
    }

    setSavingTarget(true);
    try {
      await saveSavingsTarget({
        targetMonth: month,
        targetYear: year,
        targetAmount: Math.round(amt * 100) / 100,
        currency,
        notes: targetNotes.trim(),
      });
      addToast('Monthly savings target updated.', 'success');
      setTargetModalOpen(false);
      await loadData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingTarget(false);
    }
  };

  const chartData = [...history]
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth))
    .map((h) => ({
      ...h,
      label: formatMonthLabel(h.yearMonth),
    }));

  return (
    <div>
      <PageHeader
        title="Savings Planner"
        subtitle="Set monthly savings targets and compare actual net savings against targets over time."
        actions={
          <>
            <select
              className="form-control"
              style={{ width: 135 }}
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={m}>
                  {new Date(2000, m - 1, 1).toLocaleString('en-US', { month: 'long' })}
                </option>
              ))}
            </select>
            <input
              type="number"
              className="form-control"
              style={{ width: 95 }}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            />
            <div style={{ width: 95 }}>
              <CurrencySelect value={currency} onChange={setCurrency} />
            </div>
          </>
        }
      />

      <ErrorState message={error} onRetry={loadData} onDismiss={() => setError('')} />

      {loading ? (
        <div className="card">
          <LoadingSkeleton rows={6} columns={4} />
        </div>
      ) : (
        <>
          <SavingsSummary summary={summary} onEditTarget={openTargetModal} />

          <div style={{ marginBottom: 20 }}>
            <ChartCard
              title="Monthly Savings vs Target History"
              description="Actual monthly savings compared against configured monthly targets."
              isEmpty={chartData.length === 0}
            >
              <ResponsiveContainer width="100%" height={290}>
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                  <YAxis
                    tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
                    tickFormatter={(v) => formatCurrency(v, currency).replace(/\.00$/, '')}
                    width={82}
                  />
                  <Tooltip
                    formatter={(val, name) => [formatCurrency(val, currency), name]}
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      borderRadius: 8,
                    }}
                  />
                  <Legend />
                  <Bar dataKey="actualSavings" name="Actual Savings" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="targetAmount" name="Target Savings" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: 12 }}>
              Monthly Savings History
            </h2>
            {history.length === 0 ? (
              <EmptyState title="No monthly history yet" description="Record income and expense transactions to view savings history." />
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Income</th>
                      <th>Expenses</th>
                      <th>Actual Savings</th>
                      <th>Target</th>
                      <th>Achievement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((row) => (
                      <tr key={row.yearMonth}>
                        <td style={{ fontWeight: 600 }}>{formatMonthLabel(row.yearMonth)}</td>
                        <td style={{ color: 'var(--color-success)' }}>
                          {formatCurrency(row.totalIncome, currency)}
                        </td>
                        <td style={{ color: 'var(--color-danger)' }}>
                          {formatCurrency(row.totalExpenses, currency)}
                        </td>
                        <td
                          style={{
                            fontWeight: 700,
                            color: row.actualSavings >= 0 ? 'var(--color-success)' : 'var(--color-danger)',
                          }}
                        >
                          {formatCurrency(row.actualSavings, currency)}
                        </td>
                        <td>
                          {row.hasTarget ? formatCurrency(row.targetAmount, currency) : 'Not set'}
                        </td>
                        <td>{row.hasTarget ? `${row.achievementPct}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <Modal
        isOpen={targetModalOpen}
        title={`Set Monthly Savings Target (${month}/${year})`}
        onClose={() => setTargetModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTargetModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="target-form" className="btn btn-primary" disabled={savingTarget}>
              {savingTarget ? 'Saving...' : 'Save Target'}
            </button>
          </>
        }
      >
        <form id="target-form" onSubmit={handleSaveTarget} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="st-amt">Target Savings Amount ({currency}) *</label>
            <input
              id="st-amt"
              type="number"
              min="0.01"
              step="0.01"
              className="form-control"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="st-notes">Notes</label>
            <input
              id="st-notes"
              type="text"
              className="form-control"
              value={targetNotes}
              onChange={(e) => setTargetNotes(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
