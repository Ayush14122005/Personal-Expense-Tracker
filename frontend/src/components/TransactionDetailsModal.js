import React from 'react';
import Modal from './Modal';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export default function TransactionDetailsModal({ transaction, onClose }) {
  if (!transaction) return null;
  const isIncome = transaction.transactionType === 'INCOME';

  const rows = [
    { label: 'Transaction ID', value: `#${transaction.transactionId}` },
    { label: 'Type', value: transaction.transactionType },
    {
      label: 'Amount',
      value: `${isIncome ? '+' : '-'}${formatCurrency(transaction.amount, transaction.currency)}`,
    },
    { label: 'Currency', value: transaction.currency },
    { label: 'Date & Time', value: formatDateTime(transaction.transactionDate) },
    { label: 'Description', value: transaction.description },
    { label: 'Category', value: transaction.categoryName },
    { label: 'Subcategory', value: transaction.subcategory || '—' },
    { label: 'Account', value: `${transaction.accountName} (${transaction.accountType || ''})` },
    { label: 'Notes', value: transaction.notes || '—' },
  ];

  return (
    <Modal
      isOpen={Boolean(transaction)}
      title={`Transaction #${transaction.transactionId}`}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Close
        </button>
      }
    >
      <div style={{ display: 'grid', gap: 10 }}>
        {rows.map((row) => (
          <div
            key={row.label}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 16,
              paddingBottom: 8,
              borderBottom: '1px solid var(--color-border)',
            }}
          >
            <span style={{ color: 'var(--color-text-muted)', fontSize: '0.86rem' }}>{row.label}</span>
            <strong style={{ textAlign: 'right', fontSize: '0.9rem' }}>{row.value}</strong>
          </div>
        ))}
      </div>
    </Modal>
  );
}
