import React, { useEffect, useState } from 'react';
import { Bell, ChevronRight, LogOut, Menu, Search, Settings } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';
import { NAV_ITEMS } from './Sidebar';
import { fetchAlerts } from '../services/alertService';

export default function Navbar({
  user,
  health,
  onRefreshHealth,
  onToggleMobileMenu,
  onLogout,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [quickSearch, setQuickSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    fetchAlerts({ unreadOnly: true, limit: 5 })
      .then((res) => {
        if (!active) return;
        setUnreadAlerts(res?.alerts || []);
        setUnreadCount(res?.unreadCount || 0);
      })
      .catch(() => {
        // Ignore silently if Oracle DB is not connected yet
      });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const activeNav = NAV_ITEMS.find((item) => location.pathname.startsWith(item.to));
  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) {
      navigate('/transactions');
      return;
    }
    navigate(`/transactions?search=${encodeURIComponent(q)}`);
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onToggleMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div>
          <div className="topbar-breadcrumb">
            <Link to="/dashboard" style={{ color: 'inherit', textDecoration: 'none' }}>
              Home
            </Link>
            <ChevronRight size={12} />
            <span>{activeNav?.label || 'Workspace'}</span>
          </div>
          <div className="topbar-title">{activeNav?.label || 'Personal Expense Tracker'}</div>
        </div>
      </div>

      <div className="topbar-right">
        <form className="topbar-search-form" onSubmit={handleQuickSearch} role="search">
          <Search size={15} color="var(--color-text-muted)" />
          <input
            type="search"
            className="topbar-search-input"
            placeholder="Search transactions..."
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            aria-label="Quick transaction search"
          />
        </form>

        <button
          type="button"
          className="status-pill"
          onClick={onRefreshHealth}
          title={health.message}
        >
          <span className={`status-dot ${health.dbConnected ? 'ok' : 'warn'}`} />
          <span className="status-pill-text">
            {health.dbConnected
              ? health.dbMode === 'sqlite'
                ? 'Local SQLite (Kaggle Ready)'
                : 'Oracle DB Connected'
              : health.apiOnline
              ? 'DB Not Connected'
              : 'API Offline'}
          </span>
        </button>

        <ThemeToggle />

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setNotifOpen((v) => !v);
              setUserMenuOpen(false);
            }}
            aria-label="Notifications and alerts"
            title="Notifications & Smart Alerts"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="notif-badge-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>
            )}
          </button>

          {notifOpen && (
            <div className="dropdown-popover" style={{ width: 310 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong>Smart Alerts ({unreadCount})</strong>
                <Link
                  to="/alerts"
                  onClick={() => setNotifOpen(false)}
                  style={{ fontSize: '0.78rem', color: 'var(--color-primary)', fontWeight: 600 }}
                >
                  View All
                </Link>
              </div>

              {unreadAlerts.length === 0 ? (
                <p style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', marginBottom: 10 }}>
                  No unread spending alerts.
                </p>
              ) : (
                <div style={{ display: 'grid', gap: 8, marginBottom: 10 }}>
                  {unreadAlerts.map((a) => (
                    <div
                      key={a.alertId}
                      style={{
                        padding: 8,
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--color-surface-muted)',
                        fontSize: '0.8rem',
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>{a.alertTitle}</div>
                      <div style={{ color: 'var(--color-text-muted)' }}>{a.alertType}</div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ paddingTop: 8, borderTop: '1px solid var(--color-border)', fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
                <strong>Oracle SQL:</strong> {health.message}
              </div>
            </div>
          )}
        </div>

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="user-menu-trigger"
            onClick={() => {
              setUserMenuOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-label="Open user menu"
          >
            <div className="user-avatar">{initials}</div>
            <span className="user-name">{user?.fullName || 'User'}</span>
          </button>

          {userMenuOpen && (
            <div className="dropdown-popover" style={{ width: 220 }}>
              <div style={{ padding: '4px 8px 10px', borderBottom: '1px solid var(--color-border)', marginBottom: 6 }}>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{user?.fullName}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>{user?.email}</div>
              </div>
              <button
                type="button"
                className="dropdown-item-btn"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/settings');
                }}
              >
                <Settings size={15} /> Settings
              </button>
              <button
                type="button"
                className="dropdown-item-btn"
                style={{ color: 'var(--color-danger)' }}
                onClick={() => {
                  setUserMenuOpen(false);
                  onLogout();
                }}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
