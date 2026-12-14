import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import ToastNotification from '../components/ToastNotification';

export default function MainLayout() {
  const { user, health, refreshHealth, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        user={user}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={logout}
      />

      <div className="main-wrapper">
        <Navbar
          user={user}
          health={health}
          onRefreshHealth={refreshHealth}
          onToggleMobileMenu={() => setMobileOpen((v) => !v)}
          onLogout={logout}
        />

        <main className="page-content">
          <Outlet />
        </main>
      </div>

      <ToastNotification />
    </div>
  );
}
