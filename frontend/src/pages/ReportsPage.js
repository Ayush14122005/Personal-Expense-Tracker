import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { downloadReportFile, fetchReportPreview } from '../services/reportService';
import { formatCurrency } from '../utils/formatters';
import PageHeader from '../components/PageHeader';
import FilterPanel from '../components/FilterPanel';
import CurrencySelect from '../components/CurrencySelect';
import DateRangeFilter from '../components/DateRangeFilter';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';

export default function ReportsPage() {
  const { addToast } = useToast();
  const now = new Date();

  const [reportType, setReportType] = useState('transactions');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currency, setCurrency] = useState('');
  const [txType, setTxType] = useState('');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');

  const buildQueryParams = useCallback(() => {
    const params = { reportType, month, year };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (currency) params.currency = currency;
    if (txType) params.type = txType;
    return params;
  }, [reportType, startDate, endDate, currency, txType, month, year]);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchReportPreview(buildQueryParams());
      setPreview(data);
    } catch (err) {
      setError(err.message || 'Failed to load financial report.');
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const filename = await downloadReportFile({ ...buildQueryParams(), format });
      addToast(`Exported ${filename}`, 'success');
    } catch (err) {
      addToast(err.message || `Failed to export ${format.toUpperCase()}`, 'error');
    } finally {
      setExporting('');
    }
  };

  return (
    <div>
      <PageHeader
        title="Financial Reports & Exports"
        subtitle="Generate filtered financial statements and export to CSV, Excel (.xlsx), or PDF."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={Boolean(exporting)}
              onClick={() => handleExport('csv')}
            >
              <Download size={16} /> {exporting === 'csv' ? 'Exporting...' : 'Export CSV'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={Boolean(exporting)}
              onClick={() => handleExport('excel')}
            >
              <FileSpreadsheet size={16} /> {exporting === 'excel' ? 'Exporting...' : 'Export Excel'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={Boolean(exporting)}
              onClick={() => handleExport('pdf')}
            >
              <FileText size={16} /> {exporting === 'pdf' ? 'Exporting...' : 'Export PDF'}
            </button>
          </>
        }
      />

      <ErrorState message={error} onRetry={loadPreview} onDismiss={() => setError('')} />

      <div className="card" style={{ marginBottom: 20 }}>
        <FilterPanel
          onReset={() => {
            setReportType('transactions');
            setStartDate('');
            setEndDate('');
            setCurrency('');
            setTxType('');
          }}
        >
          <select
            className="form-control"
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            aria-label="Report type"
          >
            <option value="transactions">Transactions Report</option>
            <option value="monthly">Monthly Summary Report</option>
            <option value="category">Category-Wise Report</option>
            <option value="budget">Budget Performance Report</option>
          </select>

          {reportType === 'budget' ? (
            <>
              <select
                className="form-control"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                aria-label="Budget month"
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
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                aria-label="Budget year"
              />
            </>
          ) : (
            <>
              <DateRangeFilter
                startDate={startDate}
                endDate={endDate}
                onStartDateChange={setStartDate}
                onEndDateChange={setEndDate}
              />
              <select
                className="form-control"
                value={txType}
                onChange={(e) => setTxType(e.target.value)}
                aria-label="Filter by income or expense"
              >
                <option value="">Income &amp; Expenses</option>
                <option value="INCOME">Income Only</option>
                <option value="EXPENSE">Expenses Only</option>
              </select>
            </>
          )}

          <CurrencySelect
            value={currency}
            onChange={setCurrency}
            includeAllOption
          />
        </FilterPanel>

        {preview?.overallSummary?.length > 0 && (
          <div className="kpi-grid" style={{ marginBottom: 18 }}>
            {preview.overallSummary.map((s) => (
              <div className="kpi-card" key={s.currency}>
                <div className="kpi-label">Summary ({s.currency})</div>
                <div style={{ fontSize: '0.88rem', display: 'grid', gap: 4, marginTop: 4 }}>
                  <div>
                    Income:{' '}
                    <strong style={{ color: 'var(--color-success)' }}>
                      {formatCurrency(s.totalIncome, s.currency)}
                    </strong>
                  </div>
                  <div>
                    Expenses:{' '}
                    <strong style={{ color: 'var(--color-danger)' }}>
                      {formatCurrency(s.totalExpenses, s.currency)}
                    </strong>
                  </div>
                  <div>
                    Net Savings: <strong>{formatCurrency(s.netSavings, s.currency)}</strong> (
                    {s.totalIncome > 0 ? `${s.savingsRate}%` : 'N/A'})
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <LoadingSkeleton rows={6} columns={5} />
        ) : !preview?.rows?.length ? (
          <EmptyState
            title="No report rows for selected criteria"
            description="Adjust the date range, report type, or currency filter, or record transactions first."
          />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  {preview.columns.map((col) => (
                    <th key={col.key}>{col.header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 100).map((row, idx) => (
                  <tr key={idx}>
                    {preview.columns.map((col) => (
                      <td key={col.key}>{String(row[col.key] ?? '—')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.rows.length > 100 && (
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 10 }}>
                Showing first 100 rows in preview; CSV/Excel/PDF exports include all {preview.rows.length} rows.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
