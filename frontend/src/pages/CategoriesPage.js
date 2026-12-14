import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Car,
  Eye,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Lock,
  Pencil,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  TrendingUp,
  Utensils,
  Zap,
} from 'lucide-react';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import {
  createCategory,
  deleteCategory,
  fetchCategories,
  updateCategory,
} from '../services/categoryService';
import { formatDateTime } from '../utils/formatters';
import PageHeader from '../components/PageHeader';
import FilterPanel from '../components/FilterPanel';
import SearchBar from '../components/SearchBar';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import ConfirmationModal from '../components/ConfirmationModal';

function getCategoryIcon(categoryName = '', categoryType = 'EXPENSE') {
  const n = categoryName.toLowerCase();
  if (n.includes('food') || n.includes('grocer')) return Utensils;
  if (n.includes('transport') || n.includes('travel')) return Car;
  if (n.includes('rent') || n.includes('house')) return Home;
  if (n.includes('shop') || n.includes('apparel')) return ShoppingBag;
  if (n.includes('educat') || n.includes('scholar')) return GraduationCap;
  if (n.includes('health')) return HeartPulse;
  if (n.includes('electric') || n.includes('bill') || n.includes('sub')) return Zap;
  if (n.includes('gift')) return Gift;
  if (n.includes('salary') || n.includes('business') || n.includes('freelanc')) return Briefcase;
  if (categoryType === 'INCOME') return TrendingUp;
  return Tag;
}

export default function CategoriesPage() {
  const { addToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [form, setForm] = useState({ categoryName: '', categoryType: 'EXPENSE', description: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (typeFilter) params.type = typeFilter;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      const data = await fetchCategories(params);
      setCategories(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load categories.');
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, debouncedSearch]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    setForm({ categoryName: '', categoryType: typeFilter || 'EXPENSE', description: '' });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setFormError('');
    setForm({
      categoryName: cat.categoryName,
      categoryType: cat.categoryType,
      description: cat.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');

    const cleanName = form.categoryName.trim();
    if (!cleanName) {
      setFormError('Category name is required.');
      return;
    }

    // Frontend duplicate validation within same scope/type
    const duplicate = categories.some(
      (c) =>
        c.categoryName.toLowerCase() === cleanName.toLowerCase() &&
        c.categoryType === form.categoryType &&
        (!editing || c.categoryId !== editing.categoryId)
    );
    if (duplicate) {
      setFormError(`A ${form.categoryType.toLowerCase()} category named "${cleanName}" already exists.`);
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing.categoryId, {
          ...form,
          categoryName: cleanName,
        });
        addToast('Category updated.', 'success');
      } else {
        await createCategory({
          ...form,
          categoryName: cleanName,
        });
        addToast('Category created.', 'success');
      }
      setModalOpen(false);
      await loadCategories();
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
      await deleteCategory(deleteTarget.categoryId);
      addToast('Category deleted.', 'success');
      setDeleteTarget(null);
      await loadCategories();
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
        title="Categories"
        subtitle="Manage income and expense categories and view transaction usage counts."
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={18} /> Add Category
          </button>
        }
      />

      <ErrorState message={error} onRetry={loadCategories} onDismiss={() => setError('')} />

      <div className="card">
        <FilterPanel
          onReset={() => {
            setSearch('');
            setTypeFilter('');
          }}
        >
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search categories..."
            ariaLabel="Search categories"
          />
          <select
            className="form-control"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by category type"
          >
            <option value="">All Category Types</option>
            <option value="EXPENSE">Expense Categories</option>
            <option value="INCOME">Income Categories</option>
          </select>
        </FilterPanel>

        {loading ? (
          <LoadingSkeleton rows={6} columns={5} />
        ) : categories.length === 0 ? (
          <EmptyState
            title="No categories found"
            description="Adjust your search/filter or create a custom category."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreate}>
                <Plus size={16} /> Add Category
              </button>
            }
          />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Transactions</th>
                  <th>Scope</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => {
                  const Icon = getCategoryIcon(cat.categoryName, cat.categoryType);
                  const isIncome = cat.categoryType === 'INCOME';
                  return (
                    <tr key={cat.categoryId}>
                      <td style={{ color: 'var(--color-text-muted)' }}>#{cat.categoryId}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div
                            className={`kpi-icon-box ${isIncome ? 'income' : 'expense'}`}
                            style={{ width: 30, height: 30 }}
                          >
                            <Icon size={15} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 600 }}>{cat.categoryName}</div>
                            {cat.description && (
                              <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
                                {cat.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${isIncome ? 'badge-income' : 'badge-expense'}`}>
                          {cat.categoryType}
                        </span>
                      </td>
                      <td>
                        <strong>{cat.transactionCount ?? 0}</strong>
                      </td>
                      <td>
                        {cat.isDefault ? (
                          <span className="badge badge-neutral">
                            <Lock size={12} /> System Default
                          </span>
                        ) : (
                          <span className="badge badge-neutral">Custom</span>
                        )}
                      </td>
                      <td>{formatDateTime(cat.createdAt)}</td>
                      <td>
                        <div className="actions-cell">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setViewing(cat)}
                            title="View category details"
                          >
                            <Eye size={14} />
                          </button>
                          {!cat.isDefault && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => openEdit(cat)}
                              >
                                <Pencil size={14} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ color: 'var(--color-danger)' }}
                                onClick={() => setDeleteTarget(cat)}
                              >
                                <Trash2 size={14} /> Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        title={editing ? 'Edit Custom Category' : 'Add Custom Category'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="category-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Category'}
            </button>
          </>
        }
      >
        <ErrorState message={formError} onDismiss={() => setFormError('')} />
        <form id="category-form" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="cat-name">Category Name *</label>
            <input
              id="cat-name"
              type="text"
              maxLength={100}
              className="form-control"
              value={form.categoryName}
              onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cat-type">Category Type *</label>
            <select
              id="cat-type"
              className="form-control"
              value={form.categoryType}
              disabled={Boolean(editing && editing.transactionCount > 0)}
              onChange={(e) => setForm({ ...form, categoryType: e.target.value })}
            >
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </select>
            {editing && editing.transactionCount > 0 && (
              <span style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
                Type cannot be changed while {editing.transactionCount} transaction(s) reference this category.
              </span>
            )}
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cat-desc">Description</label>
            <textarea
              id="cat-desc"
              rows={2}
              maxLength={255}
              className="form-control"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(viewing)}
        title={viewing ? viewing.categoryName : ''}
        onClose={() => setViewing(null)}
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setViewing(null)}>
            Close
          </button>
        }
      >
        {viewing && (
          <div style={{ display: 'grid', gap: 10 }}>
            {[
              { label: 'Category ID', value: `#${viewing.categoryId}` },
              { label: 'Name', value: viewing.categoryName },
              { label: 'Type', value: viewing.categoryType },
              { label: 'Scope', value: viewing.isDefault ? 'System Default' : 'Custom User Category' },
              { label: 'Transactions Count', value: String(viewing.transactionCount ?? 0) },
              { label: 'Description', value: viewing.description || '—' },
              { label: 'Created Date', value: formatDateTime(viewing.createdAt) },
            ].map((row) => (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 14,
                  paddingBottom: 8,
                  borderBottom: '1px solid var(--color-border)',
                }}
              >
                <span style={{ color: 'var(--color-text-muted)', fontSize: '0.86rem' }}>{row.label}</span>
                <strong>{row.value}</strong>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Category"
        message="Are you sure you want to delete this custom category? Categories referenced by transactions cannot be deleted."
        details={
          deleteTarget
            ? [
                { label: 'Category', value: deleteTarget.categoryName },
                { label: 'Type', value: deleteTarget.categoryType },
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
