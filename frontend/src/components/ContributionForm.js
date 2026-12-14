import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import ErrorState from './ErrorState';

export default function ContributionForm({
  isOpen,
  onClose,
  onSubmit,
  goal = null,
  initialContribution = null,
}) {
  const isEdit = Boolean(initialContribution);
  const [amount, setAmount] = useState('');
  const [contributionDate, setContributionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialContribution) {
      setAmount(String(initialContribution.amount));
      setContributionDate(
        new Date(initialContribution.contributionDate).toISOString().slice(0, 10)
      );
      setNotes(initialContribution.notes || '');
    } else {
      setAmount('');
      setContributionDate(new Date().toISOString().slice(0, 10));
      setNotes('');
    }
  }, [isOpen, initialContribution]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Contribution amount must be greater than 0.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        amount: Math.round(num * 100) / 100,
        contributionDate: contributionDate ? new Date(contributionDate).toISOString() : new Date().toISOString(),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save contribution.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={
        isEdit
          ? `Edit Contribution — ${goal?.goalName || ''}`
          : `Add Contribution — ${goal?.goalName || ''}`
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="contrib-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Record Contribution'}
          </button>
        </>
      }
    >
      <ErrorState message={error} onDismiss={() => setError('')} />
      <p style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', marginBottom: 12 }}>
        Goal contributions are tracked separately and do not count as ordinary expenses.
      </p>
      <form id="contrib-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-group">
          <label className="form-label" htmlFor="c-amount">
            Amount ({goal?.currency || 'INR'}) *
          </label>
          <input
            id="c-amount"
            type="number"
            min="0.01"
            step="0.01"
            className="form-control"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="c-date">Date *</label>
          <input
            id="c-date"
            type="date"
            className="form-control"
            value={contributionDate}
            onChange={(e) => setContributionDate(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="c-notes">Notes</label>
          <input
            id="c-notes"
            type="text"
            maxLength={255}
            className="form-control"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Monthly savings transfer"
          />
        </div>
      </form>
    </Modal>
  );
}
