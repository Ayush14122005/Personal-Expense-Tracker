import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  addGoalContribution,
  createGoal,
  deleteGoal,
  fetchGoalContributions,
  fetchGoals,
  updateGoal,
  updateGoalContribution,
} from '../services/goalService';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import PageHeader from '../components/PageHeader';
import CurrencySelect from '../components/CurrencySelect';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import FinancialGoalCard from '../components/FinancialGoalCard';
import ContributionForm from '../components/ContributionForm';
import Modal from '../components/Modal';
import ConfirmationModal from '../components/ConfirmationModal';

export default function FinancialGoalsPage() {
  const { addToast } = useToast();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalForm, setGoalForm] = useState({
    goalName: '',
    targetAmount: '',
    targetDate: '',
    currency: 'INR',
    goalDescription: '',
    goalStatus: 'ACTIVE',
  });
  const [goalFormErr, setGoalFormErr] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  const [contribGoal, setContribGoal] = useState(null);
  const [editingContrib, setEditingContrib] = useState(null);
  const [contribOpen, setContribOpen] = useState(false);

  const [historyGoal, setHistoryGoal] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchGoals();
      setGoals(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load financial goals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const openCreateGoal = () => {
    setEditingGoal(null);
    setGoalFormErr('');
    setGoalForm({
      goalName: '',
      targetAmount: '',
      targetDate: '',
      currency: 'INR',
      goalDescription: '',
      goalStatus: 'ACTIVE',
    });
    setGoalModalOpen(true);
  };

  const openEditGoal = (g) => {
    setEditingGoal(g);
    setGoalFormErr('');
    setGoalForm({
      goalName: g.goalName,
      targetAmount: String(g.targetAmount),
      targetDate: g.targetDate ? new Date(g.targetDate).toISOString().slice(0, 10) : '',
      currency: g.currency,
      goalDescription: g.goalDescription || '',
      goalStatus: g.goalStatus || 'ACTIVE',
    });
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    if (savingGoal) return;
    setGoalFormErr('');

    const target = Number(goalForm.targetAmount);
    if (!goalForm.goalName.trim()) {
      setGoalFormErr('Goal name is required.');
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setGoalFormErr('Target amount must be greater than 0.');
      return;
    }

    setSavingGoal(true);
    try {
      const payload = {
        goalName: goalForm.goalName.trim(),
        targetAmount: Math.round(target * 100) / 100,
        targetDate: goalForm.targetDate || null,
        currency: goalForm.currency,
        goalDescription: goalForm.goalDescription.trim(),
        goalStatus: goalForm.goalStatus,
      };
      if (editingGoal) {
        await updateGoal(editingGoal.goalId, payload);
        addToast('Goal updated.', 'success');
      } else {
        await createGoal(payload);
        addToast('Goal created.', 'success');
      }
      setGoalModalOpen(false);
      await loadGoals();
    } catch (err) {
      setGoalFormErr(err.message);
    } finally {
      setSavingGoal(false);
    }
  };

  const handleSaveContribution = async (payload) => {
    if (!contribGoal) return;
    if (editingContrib) {
      await updateGoalContribution(contribGoal.goalId, editingContrib.contributionId, payload);
      addToast('Contribution updated.', 'success');
    } else {
      await addGoalContribution(contribGoal.goalId, payload);
      addToast('Contribution recorded.', 'success');
    }
    await loadGoals();
    if (historyGoal && historyGoal.goalId === contribGoal.goalId) {
      const items = await fetchGoalContributions(contribGoal.goalId);
      setHistoryItems(items || []);
    }
  };

  const openHistory = async (goal) => {
    setHistoryGoal(goal);
    setHistoryLoading(true);
    try {
      const items = await fetchGoalContributions(goal.goalId);
      setHistoryItems(items || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteGoal(deleteTarget.goalId);
      addToast('Goal deleted.', 'success');
      setDeleteTarget(null);
      await loadGoals();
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
        title="Financial Goals"
        subtitle="Plan emergency funds, travel, education, or major purchases with separate contribution tracking."
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreateGoal}>
            <Plus size={18} /> Create Goal
          </button>
        }
      />

      <ErrorState message={error} onRetry={loadGoals} onDismiss={() => setError('')} />

      <div className="card">
        {loading ? (
          <LoadingSkeleton rows={4} columns={3} />
        ) : goals.length === 0 ? (
          <EmptyState
            title="No financial goals yet"
            description="Create a savings goal such as an Emergency Fund, Laptop, or Education Fees."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreateGoal}>
                <Plus size={16} /> Create First Goal
              </button>
            }
          />
        ) : (
          <div className="cards-grid">
            {goals.map((g) => (
              <FinancialGoalCard
                key={g.goalId}
                goal={g}
                onAddContribution={(item) => {
                  setContribGoal(item);
                  setEditingContrib(null);
                  setContribOpen(true);
                }}
                onViewHistory={openHistory}
                onEdit={openEditGoal}
                onDelete={(item) => setDeleteTarget(item)}
              />
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={goalModalOpen}
        title={editingGoal ? 'Edit Financial Goal' : 'Create Financial Goal'}
        onClose={() => setGoalModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="goal-form" className="btn btn-primary" disabled={savingGoal}>
              {savingGoal ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
            </button>
          </>
        }
      >
        <ErrorState message={goalFormErr} onDismiss={() => setGoalFormErr('')} />
        <form id="goal-form" onSubmit={handleSaveGoal} className="form-grid">
          <div className="form-group full-width">
            <label className="form-label" htmlFor="g-name">Goal Name *</label>
            <input
              id="g-name"
              type="text"
              className="form-control"
              value={goalForm.goalName}
              onChange={(e) => setGoalForm({ ...goalForm, goalName: e.target.value })}
              placeholder="e.g., Emergency Fund, New Laptop"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="g-target">Target Amount *</label>
            <input
              id="g-target"
              type="number"
              min="0.01"
              step="0.01"
              className="form-control"
              value={goalForm.targetAmount}
              onChange={(e) => setGoalForm({ ...goalForm, targetAmount: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="g-curr">Currency *</label>
            <CurrencySelect
              id="g-curr"
              value={goalForm.currency}
              onChange={(val) => setGoalForm({ ...goalForm, currency: val })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="g-date">Target Date (Optional)</label>
            <input
              id="g-date"
              type="date"
              className="form-control"
              value={goalForm.targetDate}
              onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })}
            />
          </div>
          {editingGoal && (
            <div className="form-group">
              <label className="form-label" htmlFor="g-status">Status</label>
              <select
                id="g-status"
                className="form-control"
                value={goalForm.goalStatus}
                onChange={(e) => setGoalForm({ ...goalForm, goalStatus: e.target.value })}
              >
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
          )}
          <div className="form-group full-width">
            <label className="form-label" htmlFor="g-desc">Description</label>
            <textarea
              id="g-desc"
              rows={2}
              className="form-control"
              value={goalForm.goalDescription}
              onChange={(e) => setGoalForm({ ...goalForm, goalDescription: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <ContributionForm
        isOpen={contribOpen}
        onClose={() => {
          setContribOpen(false);
          setEditingContrib(null);
        }}
        onSubmit={handleSaveContribution}
        goal={contribGoal}
        initialContribution={editingContrib}
      />

      <Modal
        isOpen={Boolean(historyGoal)}
        title={historyGoal ? `Contributions — ${historyGoal.goalName}` : ''}
        onClose={() => setHistoryGoal(null)}
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setHistoryGoal(null)}>
            Close
          </button>
        }
      >
        {historyLoading ? (
          <LoadingSkeleton rows={4} columns={3} />
        ) : historyItems.length === 0 ? (
          <EmptyState title="No contributions yet" description="Add your first savings contribution to this goal." />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Notes</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {historyItems.map((c) => (
                  <tr key={c.contributionId}>
                    <td>{formatDateTime(c.contributionDate)}</td>
                    <td style={{ fontWeight: 600, color: 'var(--color-success)' }}>
                      +{formatCurrency(c.amount, historyGoal?.currency)}
                    </td>
                    <td>{c.notes || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setContribGoal(historyGoal);
                          setEditingContrib(c);
                          setContribOpen(true);
                        }}
                      >
                        <Pencil size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Financial Goal"
        message="Delete this financial goal and its contribution history?"
        details={
          deleteTarget
            ? [
                { label: 'Goal', value: deleteTarget.goalName },
                { label: 'Saved', value: formatCurrency(deleteTarget.currentSavedAmount, deleteTarget.currency) },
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
