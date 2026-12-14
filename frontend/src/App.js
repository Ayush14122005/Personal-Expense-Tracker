import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import LoadingSkeleton from './components/LoadingSkeleton';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const TransactionsPage = lazy(() => import('./pages/TransactionsPage'));
const IncomePage = lazy(() => import('./pages/IncomePage'));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const AccountsPage = lazy(() => import('./pages/AccountsPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const BudgetsDashboardPage = lazy(() => import('./pages/BudgetsDashboardPage'));
const ManageBudgetsPage = lazy(() => import('./pages/ManageBudgetsPage'));
const BudgetPerformancePage = lazy(() => import('./pages/BudgetPerformancePage'));
const SpendingAnalysisPage = lazy(() => import('./pages/SpendingAnalysisPage'));
const RecommendationsPage = lazy(() => import('./pages/RecommendationsPage'));
const FinancialGoalsPage = lazy(() => import('./pages/FinancialGoalsPage'));
const SavingsPlannerPage = lazy(() => import('./pages/SavingsPlannerPage'));
const RecurringTransactionsPage = lazy(() => import('./pages/RecurringTransactionsPage'));
const BillRemindersPage = lazy(() => import('./pages/BillRemindersPage'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function PageFallback() {
  return (
    <div className="card" style={{ margin: '24px auto', maxWidth: 1200 }}>
      <LoadingSkeleton rows={6} columns={4} />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route element={<ProtectedRoute />}>
                  <Route element={<MainLayout />}>
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/transactions" element={<TransactionsPage />} />
                    <Route path="/income" element={<IncomePage />} />
                    <Route path="/expenses" element={<ExpensesPage />} />
                    <Route path="/categories" element={<CategoriesPage />} />
                    <Route path="/accounts" element={<AccountsPage />} />
                    <Route path="/analytics" element={<AnalyticsPage />} />
                    <Route path="/spending-analysis" element={<SpendingAnalysisPage />} />
                    <Route path="/recommendations" element={<RecommendationsPage />} />
                    <Route path="/budgets" element={<BudgetsDashboardPage />} />
                    <Route path="/budgets/manage" element={<ManageBudgetsPage />} />
                    <Route path="/budgets/performance" element={<BudgetPerformancePage />} />
                    <Route path="/goals" element={<FinancialGoalsPage />} />
                    <Route path="/savings" element={<SavingsPlannerPage />} />
                    <Route path="/recurring" element={<RecurringTransactionsPage />} />
                    <Route path="/reminders" element={<BillRemindersPage />} />
                    <Route path="/alerts" element={<AlertsPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
