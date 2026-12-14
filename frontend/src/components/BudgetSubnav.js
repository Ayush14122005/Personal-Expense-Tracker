import React from 'react';
import { NavLink } from 'react-router-dom';

export default function BudgetSubnav() {
  return (
    <div className="subnav-tabs" role="tablist" aria-label="Budget views">
      <NavLink
        to="/budgets"
        end
        className={({ isActive }) => `subnav-tab ${isActive ? 'active' : ''}`}
      >
        Budget Dashboard
      </NavLink>
      <NavLink
        to="/budgets/manage"
        className={({ isActive }) => `subnav-tab ${isActive ? 'active' : ''}`}
      >
        Manage Budgets
      </NavLink>
      <NavLink
        to="/budgets/performance"
        className={({ isActive }) => `subnav-tab ${isActive ? 'active' : ''}`}
      >
        Budget Performance
      </NavLink>
    </div>
  );
}
