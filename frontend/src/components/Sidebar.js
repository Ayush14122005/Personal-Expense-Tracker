import React from 'react';
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Bell,
  BellRing,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  PiggyBank,
  Repeat,
  Settings,
  Tags,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Core Finance' },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight, group: 'Core Finance' },
  { to: '/income', label: 'Income', icon: TrendingUp, group: 'Core Finance' },
  { to: '/expenses', label: 'Expenses', icon: TrendingDown, group: 'Core Finance' },
  { to: '/categories', label: 'Categories', icon: Tags, group: 'Core Finance' },
  { to: '/accounts', label: 'Accounts', icon: Landmark, group: 'Core Finance' },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, group: 'Intelligence' },
  { to: '/spending-analysis', label: 'Spending Analysis', icon: Activity, group: 'Intelligence' },
  { to: '/recommendations', label: 'Recommendations', icon: Lightbulb, group: 'Intelligence' },
  { to: '/budgets', label: 'Budgets', icon: Wallet, group: 'Planning & Goals' },
  { to: '/goals', label: 'Financial Goals', icon: Target, group: 'Planning & Goals' },
  { to: '/savings', label: 'Savings Planner', icon: PiggyBank, group: 'Planning & Goals' },
  { to: '/recurring', label: 'Recurring Rules', icon: Repeat, group: 'Automation & Alerts' },
  { to: '/reminders', label: 'Bill Reminders', icon: BellRing, group: 'Automation & Alerts' },
  { to: '/alerts', label: 'Smart Alerts', icon: Bell, group: 'Automation & Alerts' },
  { to: '/reports', label: 'Reports', icon: FileSpreadsheet, group: 'System' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'System' },
];

const GROUPS = ['Core Finance', 'Intelligence', 'Planning & Goals', 'Automation & Alerts', 'System'];

export default function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onLogout,
}) {
  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <div
        className={`sidebar-overlay ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Sidebar navigation">
        <div className="sidebar-brand">
          <div className="brand-left">
            <div className="brand-icon">
              <Wallet size={20} />
            </div>
            <div className="brand-text">
              <div className="brand-title">ExpenseTracker</div>
              <div className="brand-subtitle">Oracle Finance Suite</div>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {GROUPS.map((groupName) => (
            <React.Fragment key={groupName}>
              <div className="nav-section-label">{groupName}</div>
              {NAV_ITEMS.filter((i) => i.group === groupName).map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                    onClick={onCloseMobile}
                    title={collapsed ? item.label : undefined}
                  >
                    <span className="nav-link-left">
                      <Icon size={17} style={{ flexShrink: 0 }} />
                      <span className="nav-link-label">{item.label}</span>
                    </span>
                    {item.phase && <span className="phase-badge">{item.phase}</span>}
                  </NavLink>
                );
              })}
            </React.Fragment>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-box">
            <div className="user-avatar">{initials}</div>
            <div className="sidebar-user-meta" style={{ minWidth: 0 }}>
              <div
                style={{
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.84rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.fullName || 'User'}
              </div>
              <div
                style={{
                  color: '#94a3b8',
                  fontSize: '0.74rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.email}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={onLogout}
            title="Sign out"
          >
            <LogOut size={15} />
            <span className="sidebar-logout-label">Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
