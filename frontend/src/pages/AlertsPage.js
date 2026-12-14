import React, { useCallback, useEffect, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  fetchAlertHistory,
  fetchAlerts,
  markAlertRead,
  markAllAlertsRead,
} from '../services/alertService';
import PageHeader from '../components/PageHeader';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import SpendingAlert from '../components/SpendingAlert';

export default function AlertsPage() {
  const { addToast } = useToast();
  const [tab, setTab] = useState('unread');
  const [alerts, setAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'unread') {
        const res = await fetchAlerts({ unreadOnly: true });
        setAlerts(res?.alerts || []);
        setUnreadCount(res?.unreadCount || 0);
      } else {
        const [hist, active] = await Promise.all([
          fetchAlertHistory(),
          fetchAlerts({ unreadOnly: true }),
        ]);
        setAlerts(hist || []);
        setUnreadCount(active?.unreadCount || 0);
      }
    } catch (err) {
      setError(err.message || 'Failed to load spending alerts.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleMarkRead = async (alertId) => {
    try {
      await markAlertRead(alertId);
      addToast('Alert marked as read.', 'success');
      await loadAlerts();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllAlertsRead();
      addToast('All alerts marked as read.', 'success');
      await loadAlerts();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Notifications & Smart Alerts"
        subtitle="Threshold alerts for 70%, 90%, and 100%+ budget utilisation and savings goal milestones."
        actions={
          unreadCount > 0 ? (
            <button type="button" className="btn btn-primary" onClick={handleMarkAll}>
              <CheckCheck size={17} /> Mark All Read ({unreadCount})
            </button>
          ) : null
        }
      />

      <div className="subnav-tabs">
        <button
          type="button"
          className={`subnav-tab ${tab === 'unread' ? 'active' : ''}`}
          onClick={() => setTab('unread')}
        >
          Unread Alerts ({unreadCount})
        </button>
        <button
          type="button"
          className={`subnav-tab ${tab === 'history' ? 'active' : ''}`}
          onClick={() => setTab('history')}
        >
          Alert History
        </button>
      </div>

      <ErrorState message={error} onRetry={loadAlerts} onDismiss={() => setError('')} />

      {loading ? (
        <div className="card">
          <LoadingSkeleton rows={4} columns={2} />
        </div>
      ) : alerts.length === 0 ? (
        <div className="card">
          <EmptyState
            title={tab === 'unread' ? 'No unread alerts' : 'No alert history yet'}
            description="Alerts are generated automatically when spending crosses 70%, 90%, or 100% of a budget."
          />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {alerts.map((a) => (
            <SpendingAlert
              key={a.alertId}
              alert={a}
              onMarkRead={!a.isRead ? handleMarkRead : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}
