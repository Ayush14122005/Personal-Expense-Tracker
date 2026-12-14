import React from 'react';
import { ArrowUpDown, Eye, Pencil, Trash2 } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import EmptyState from './EmptyState';

export default function TransactionTable({
  transactions = [],
  sortBy,
  sortOrder,
  onSortChange,
  onView,
  onEdit,
  onDelete,
  showIdColumn = true,
  showSubcategoryColumn = true,
  showTypeColumn = true,
  showCurrencyColumn = true,
  showActions = true,
  emptyAction,
}) {
  if (transactions.length === 0) {
    return (
      <EmptyState
        title="No transactions match your current view"
        description="Add a new transaction or adjust your search and filter criteria."
        action={emptyAction}
      />
    );
  }

  const renderSortIcon = (field) => {
    if (!onSortChange) return null;
    return (
      <ArrowUpDown
        size={13}
        style={{
          marginLeft: 4,
          verticalAlign: 'middle',
          opacity: sortBy === field ? 1 : 0.4,
        }}
      />
    );
  };

  return (
    <div className="table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            {showIdColumn && <th>ID</th>}
            <th
              className={onSortChange ? 'sortable-th' : undefined}
              onClick={() => onSortChange && onSortChange('date')}
            >
              Date {renderSortIcon('date')}
            </th>
            <th>Description</th>
            <th>Category</th>
            {showSubcategoryColumn && <th>Subcategory</th>}
            <th>Account</th>
            {showTypeColumn && <th>Type</th>}
            <th
              className={onSortChange ? 'sortable-th' : undefined}
              onClick={() => onSortChange && onSortChange('amount')}
            >
              Amount {renderSortIcon('amount')}
            </th>
            {showCurrencyColumn && <th>Currency</th>}
            {showActions && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {transactions.map((tx) => {
            const isIncome = tx.transactionType === 'INCOME';
            return (
              <tr key={tx.transactionId}>
                {showIdColumn && (
                  <td style={{ color: 'var(--color-text-muted)', fontWeight: 600 }}>
                    #{tx.transactionId}
                  </td>
                )}
                <td>{formatDateTime(tx.transactionDate)}</td>
                <td>
                  <div style={{ fontWeight: 600 }}>{tx.description}</div>
                  {tx.notes && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
                      {tx.notes}
                    </div>
                  )}
                </td>
                <td>
                  <span className="badge badge-neutral">{tx.categoryName}</span>
                </td>
                {showSubcategoryColumn && (
                  <td style={{ color: 'var(--color-text-secondary)' }}>
                    {tx.subcategory || '—'}
                  </td>
                )}
                <td>{tx.accountName}</td>
                {showTypeColumn && (
                  <td>
                    <span className={`badge ${isIncome ? 'badge-income' : 'badge-expense'}`}>
                      {tx.transactionType}
                    </span>
                  </td>
                )}
                <td
                  style={{
                    fontWeight: 700,
                    color: isIncome ? 'var(--color-success)' : 'var(--color-danger)',
                  }}
                >
                  {isIncome ? '+' : '-'}
                  {formatCurrency(tx.amount, tx.currency)}
                </td>
                {showCurrencyColumn && (
                  <td>
                    <span className="badge badge-neutral">{tx.currency}</span>
                  </td>
                )}
                {showActions && (
                  <td>
                    <div className="actions-cell">
                      {onView && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onView(tx)}
                          title="View details"
                        >
                          <Eye size={14} />
                        </button>
                      )}
                      {onEdit && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onEdit(tx)}
                          title="Edit transaction"
                        >
                          <Pencil size={14} /> Edit
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => onDelete(tx)}
                          title="Delete transaction"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
