import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import PageHeader from '../components/PageHeader';

export default function SettingsPage() {
  const { user, health, refreshHealth } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Manage your profile, theme preferences, and Oracle SQL system diagnostics."
      />

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Authenticated Profile</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem', marginTop: 4 }}>{user?.fullName}</div>
          <div style={{ color: 'var(--color-text-muted)', fontSize: '0.86rem' }}>{user?.email}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Appearance</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
            <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{theme} Mode</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={toggleTheme}>
              Switch Theme
            </button>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Oracle SQL Connection</div>
          <div style={{ fontWeight: 700, marginTop: 4 }}>
            {health.dbConnected ? 'Connected' : 'Not Connected'}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
            {health.message}
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: 6, alignSelf: 'flex-start' }}
            onClick={refreshHealth}
          >
            Re-check Connection
          </button>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1.08rem', marginBottom: 6 }}>Account Management</h2>
        <p className="page-subtitle" style={{ marginBottom: 14 }}>
          Payment and receiving accounts now have a dedicated workspace with balance rules and transaction history.
        </p>
        <Link to="/accounts" className="btn btn-primary">
          Open Accounts Workspace <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
