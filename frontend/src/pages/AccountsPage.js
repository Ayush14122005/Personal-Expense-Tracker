import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import {
  createAccount,
  deleteAccount,
  fetchAccounts,
  updateAccount,
} from '../services/accountService';
import { fetchTransactions } from '../services/transactionService';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import PageHeader from '../components/PageHeader';
import FilterPanel from '../components/FilterPanel';
import SearchBar from '../components/SearchBar';
import CurrencySelect from '../components/CurrencySelect';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import TransactionTable from '../components/TransactionTable';
import Modal from '../components/Modal';
import ConfirmationModal from '../components/ConfirmationModal';

const ACCOUNT_TYPES = [
  'Cash',
  'Bank Account',
  'Savings Account',
  'Credit Card',
  'Digital Wallet',
  'Other',
];

export default function AccountsPage() {
  const { addToast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    accountName: '',
    accountType: 'Bank Account',
    currency: 'INR',
    openingBalance: '0',
    description: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [viewingAccount, setViewingAccount] = useState(null);
  const [accountHistory, setAccountHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (typeFilter) params.type = typeFilter;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      const data = await fetchAccounts(params);
      setAccounts(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load accounts.');
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, debouncedSearch]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    setForm({
      accountName: '',
      accountType: 'Bank Account',
      currency: 'INR',
      openingBalance: '0',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (acc) => {
    setEditing(acc);
    setFormError('');
    setForm({
      accountName: acc.accountName,
      accountType: acc.accountType,
      currency: acc.currency,
      openingBalance: String(acc.openingBalance ?? 0),
      description: acc.description || '',
    });
    setModalOpen(true);
  };

  const openDetails = async (acc) => {
    setViewingAccount(acc);
    setHistoryLoading(true);
    setAccountHistory([]);
    try {
      const res = await fetchTransactions({ accountId: acc.accountId, limit: 20, page: 1 });
      setAccountHistory(res.data || []);
    } catch (err) {
      addToast(err.message || 'Unable to load account transaction history.', 'error');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');

    if (!form.accountName.trim()) {
      setFormError('Account name is required.');
      return;
    }
    const opening = Number(form.openingBalance || 0);
    if (!Number.isFinite(opening) || opening < 0) {
      setFormError('Opening balance must be a valid non-negative number.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        accountName: form.accountName.trim(),
        accountType: form.accountType,
        currency: form.currency,
        openingBalance: Math.round(opening * 100) / 100,
        description: form.description.trim(),
      };
      if (editing) {
        await updateAccount(editing.accountId, payload);
        addToast('Account updated.', 'success');
      } else {
        await createAccount(payload);
        addToast('Account created.', 'success');
      }
      setModalOpen(false);
      await loadAccounts();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAccount(deleteTarget.accountId);
      addToast('Account deleted.', 'success');
      setDeleteTarget(null);
      await loadAccounts();
    } catch (err) {
      setError(err.message);
      addToast(err.message, 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle="Manage cash, bank, savings, credit card, and digital wallet accounts with currency-accurate balances."
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={18} /> Add Account
          </button>
        }
      />

      <ErrorState message={error} onRetry={loadAccounts} onDismiss={() => setError('')} />

      <div className="card" style={{ marginBottom: 20 }}>
        <FilterPanel
          onReset={() => {
            setSearch('');
            setTypeFilter('');
          }}
        >
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search accounts..."
            ariaLabel="Search accounts"
          />
          <select
            className="form-control"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by account type"
          >
            <option value="">All Account Types</option>
            {ACCOUNT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </FilterPanel>

        {loading ? (
          <LoadingSkeleton rows={4} columns={3} />
        ) : accounts.length === 0 ? (
          <EmptyState
            title="No accounts found"
            description="Create a bank, cash, or digital wallet account to start tracking balances."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreate}>
                <Plus size={16} /> Add First Account
              </button>
            }
          />
        ) : (
          <div className="cards-grid">
            {accounts.map((acc) => (
              <div className="entity-card" key={acc.accountId}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="kpi-icon-box">
                        <Landmark size={17} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1rem' }}>{acc.accountName}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                          {acc.accountType} • {acc.currency}
                        </div>
                      </div>
                    </div>
                    <span className="badge badge-neutral">{acc.transactionCount} tx</span>
                  </div>

                  {acc.description && (
                    <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', marginTop: 10 }}>
                      {acc.description}
                    </p>
                  )}

                  <div
                    style={{
                      marginTop: 14,
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--color-surface-muted)',
                      display: 'grid',
                      gap: 4,
                      fontSize: '0.83rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--color-text-muted)' }}>Opening Balance</span>
                      <span>{formatCurrency(acc.openingBalance, acc.currency)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--color-text-muted)' }}>Income / Expenses</span>
                      <span>
                        <span style={{ color: 'var(--color-success)' }}>
                          +{formatCurrency(acc.totalIncome, acc.currency)}
                        </span>{' '}
                        /{' '}
                        <span style={{ color: 'var(--color-danger)' }}>
                          -{formatCurrency(acc.totalExpenses, acc.currency)}
                        </span>
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        paddingTop: 6,
                        marginTop: 4,
                        borderTop: '1px solid var(--color-border)',
                        fontWeight: 700,
                      }}
                    >
                      <span>Current Balance</span>
                      <span>
                        {acc.hasReliableBalance
                          ? formatCurrency(acc.currentBalance, acc.currency)
                          : 'Unavailable (mixed currencies)'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="actions-cell">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openDetails(acc)}
                  >
                    <Eye size={14} /> History
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEdit(acc)}
                  >
                    <Pencil size={14} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ color: 'var(--color-danger)' }}
                    onClick={() => setDeleteTarget(acc)}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        title={editing ? 'Edit Account' : 'Add Account'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="account-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
            </button>
          </>
        }
      >
        <ErrorState message={formError} onDismiss={() => setFormError('')} />
        <form id="account-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group full-width">
            <label className="form-label" htmlFor="acc-name">Account Name *</label>
            <input
              id="acc-name"
              type="text"
              maxLength={120}
              className="form-control"
              value={form.accountName}
              onChange={(e) => setForm({ ...form, accountName: e.target.value })}
              placeholder="e.g., Main Bank Account, Cash Wallet"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="acc-type">Account Type *</label>
            <select
              id="acc-type"
              className="form-control"
              value={form.accountType}
              onChange={(e) => setForm({ ...form, accountType: e.target.value })}
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="acc-currency">Currency *</label>
            <CurrencySelect
              id="acc-currency"
              value={form.currency}
              onChange={(val) => setForm({ ...form, currency: val })}
            />
          </div>

          <div className="form-group full-width">
            <label className="form-label" htmlFor="acc-balance">Opening Balance</label>
            <input
              id="acc-balance"
              type="number"
              step="0.01"
              min="0"
              className="form-control"
              value={form.openingBalance}
              onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
            />
          </div>

          <div className="form-group full-width">
            <label className="form-label" htmlFor="acc-desc">Description</label>
            <textarea
              id="acc-desc"
              rows={2}
              maxLength={255}
              className="form-control"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional notes about this account..."
            />
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(viewingAccount)}
        title={viewingAccount ? `${viewingAccount.accountName} — Details & History` : ''}
        onClose={() => setViewingAccount(null)}
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setViewingAccount(null)}>
            Close
          </button>
        }
      >
        {viewingAccount && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'grid', gap: 8, fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Type &amp; Currency</span>
                <strong>{viewingAccount.accountType} ({viewingAccount.currency})</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Created</span>
                <strong>{formatDateTime(viewingAccount.createdAt)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Current Balance</span>
                <strong>
                  {viewingAccount.hasReliableBalance
                    ? formatCurrency(viewingAccount.currentBalance, viewingAccount.currency)
                    : 'Unavailable (mixed currencies)'}
                </strong>
              </div>
            </div>

            <div>
              <h3 style={{ fontSize: '0.96rem', marginBottom: 8 }}>Recent Account Transactions</h3>
              {historyLoading ? (
                <LoadingSkeleton rows={4} columns={4} />
              ) : (
                <TransactionTable
                  transactions={accountHistory}
                  showIdColumn={false}
                  showSubcategoryColumn={false}
                  showCurrencyColumn={false}
                  showActions={false}
                />
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Account"
        message="Are you sure you want to delete this account? Accounts with existing transactions cannot be deleted."
        details={
          deleteTarget
            ? [
                { label: 'Account', value: deleteTarget.accountName },
                { label: 'Type', value: deleteTarget.accountType },
                { label: 'Linked Transactions', value: String(deleteTarget.transactionCount ?? 0) },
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
