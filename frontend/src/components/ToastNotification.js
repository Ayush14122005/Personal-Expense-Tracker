import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export default function ToastNotification() {
  const { toasts, removeToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-item ${toast.type}`} role="status">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {toast.type === 'success' && <CheckCircle2 size={17} color="var(--color-success)" />}
            {toast.type === 'error' && <AlertCircle size={17} color="var(--color-danger)" />}
            {toast.type === 'info' && <Info size={17} color="var(--color-primary)" />}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
