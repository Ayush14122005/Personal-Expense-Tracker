import React, { useCallback, useEffect, useState } from 'react';
import { Pause, Pencil, Play, Plus, Trash2, Zap } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  createRecurringRule,
  deleteRecurringRule,
  executeRecurringRule,
  fetchRecurringRules,
  pauseRecurringRule,
  resumeRecurringRule,
  updateRecurringRule,
} from '../services/recurringService';
import { fetchCategories } from '../services/categoryService';
import { fetchAccounts } from '../services/accountService';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import PageHeader from '../components/PageHeader';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import RecurringTransactionForm from '../components/RecurringTransactionForm';
import ConfirmationModal from '../components/ConfirmationModal';

export default function RecurringTransactionsPage() {
  const { addToast } = useToast();
  const [rules, setRules] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [recRes, cats, accs] = await Promise.all([
        fetchRecurringRules(),
        fetchCategories(),
        fetchAccounts(),
      ]);
      setRules(recRes?.rules || []);
      setExecutions(recRes?.executions || []);
      setCategories(cats || []);
      setAccounts(accs || []);
    } catch (err) {
      setError(err.message || 'Failed to load recurring transactions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (payload) => {
    if (editingRule) {
      await updateRecurringRule(editingRule.recurringId, payload);
      addToast('Recurring rule updated.', 'success');
    } else {
      await createRecurringRule(payload);
      addToast('Recurring rule created.', 'success');
    }
    await loadData();
  };

  const handleToggleActive = async (rule) => {
    try {
      if (rule.isActive) {
        await pauseRecurringRule(rule.recurringId);
        addToast('Recurring rule paused.', 'info');
      } else {
        await resumeRecurringRule(rule.recurringId);
        addToast('Recurring rule resumed.', 'success');
      }
      await loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleExecuteNow = async (rule) => {
    try {
      await executeRecurringRule(rule.recurringId);
      addToast(`Generated transaction for "${rule.description}".`, 'success');
      await loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRecurringRule(deleteTarget.recurringId);
      addToast('Recurring rule deleted.', 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Recurring Transactions"
        subtitle="Automate salaries, rent, subscriptions, and bills with duplicate-safe scheduling."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingRule(null);
              setFormOpen(true);
            }}
          >
            <Plus size={18} /> Add Recurring Rule
          </button>
        }
      />

      <ErrorState message={error} onRetry={loadData} onDismiss={() => setError('')} />

      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: 12 }}>Configured Rules</h2>
        {loading ? (
          <LoadingSkeleton rows={5} columns={6} />
        ) : rules.length === 0 ? (
          <EmptyState
            title="No recurring rules yet"
            description="Set up daily, weekly, monthly, or yearly recurring income and expense rules."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingRule(null);
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> Create Recurring Rule
              </button>
            }
          />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Type</th>
                  <th>Category / Account</th>
                  <th>Frequency</th>
                  <th>Next Execution</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.recurringId}>
                    <td style={{ fontWeight: 600 }}>{r.description}</td>
                    <td>
                      <span
                        className={`badge ${
                          r.transactionType === 'INCOME' ? 'badge-income' : 'badge-expense'
                        }`}
                      >
                        {r.transactionType}
                      </span>
                    </td>
                    <td>
                      {r.categoryName} • {r.accountName}
                    </td>
                    <td>{r.frequency}</td>
                    <td>{new Date(r.nextExecutionDate).toLocaleDateString('en-IN')}</td>
                    <td style={{ fontWeight: 700 }}>
                      {formatCurrency(r.amount, r.currency)}
                    </td>
                    <td>
                      <span className={`badge ${r.isActive ? 'badge-income' : 'badge-neutral'}`}>
                        {r.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td>
                      <div className="actions-cell">
                        {r.isActive && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleExecuteNow(r)}
                            title="Generate next occurrence now"
                          >
                            <Zap size={13} /> Run
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleToggleActive(r)}
                          title={r.isActive ? 'Pause rule' : 'Resume rule'}
                        >
                          {r.isActive ? <Pause size={13} /> : <Play size={13} />}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingRule(r);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => setDeleteTarget(r)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: 12 }}>
          Generated Transaction History
        </h2>
        {executions.length === 0 ? (
          <EmptyState
            title="No recurring executions yet"
            description="Executed rules record their generated transaction IDs here to prevent duplicates."
          />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Executed At</th>
                  <th>Scheduled Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Transaction ID</th>
                </tr>
              </thead>
              <tbody>
                {executions.map((ex) => (
                  <tr key={ex.executionId}>
                    <td>{formatDateTime(ex.executedAt)}</td>
                    <td>{new Date(ex.scheduledDate).toLocaleDateString('en-IN')}</td>
                    <td style={{ fontWeight: 600 }}>{ex.description}</td>
                    <td>{formatCurrency(ex.amount, ex.currency)}</td>
                    <td>{ex.transactionId ? `#${ex.transactionId}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RecurringTransactionForm
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingRule(null);
        }}
        onSubmit={handleSave}
        initialData={editingRule}
        categories={categories}
        accounts={accounts}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Recurring Rule"
        message="Delete this recurring transaction rule? Previously generated transactions remain in your ledger."
        details={
          deleteTarget
            ? [
                { label: 'Description', value: deleteTarget.description },
                { label: 'Frequency', value: deleteTarget.frequency },
                { label: 'Amount', value: formatCurrency(deleteTarget.amount, deleteTarget.currency) },
              ]
            : []
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
