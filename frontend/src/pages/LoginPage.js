import React, { useState } from 'react';
import { Eye, EyeOff, Wallet } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ErrorState from '../components/ErrorState';
import Modal from '../components/Modal';
import ThemeToggle from '../components/ThemeToggle';

export default function LoginPage() {
  const { login, isAuthenticated, health } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setLoading(true);
    try {
      await login({ email: email.trim(), password, rememberMe });
      addToast('Signed in successfully.', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div style={{ position: 'fixed', top: 18, right: 18 }}>
        <ThemeToggle />
      </div>

      <div className="auth-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <div className="brand-icon">
            <Wallet size={20} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Sign In</h1>
            <p className="page-subtitle">Personal Expense Tracker &amp; Budget Dashboard</p>
          </div>
        </div>

        {health.checked && !health.dbConnected && (
          <ErrorState
            variant="warning"
            message={
              health.apiOnline
                ? `Backend API is online, but Oracle SQL is not connected: ${health.message}`
                : `Backend API is unreachable: ${health.message}`
            }
          />
        )}

        <ErrorState message={error} onDismiss={() => setError('')} />

        {health.checked && health.dbConnected && health.dbMode === 'sqlite' && (
          <div
            style={{
              background: 'rgba(37, 99, 235, 0.08)',
              border: '1px solid rgba(37, 99, 235, 0.24)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 12px',
              marginBottom: 14,
              fontSize: '0.82rem',
              color: 'var(--color-text-secondary)',
            }}
          >
            <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: 4 }}>
              Local SQLite Mode Active (Oracle-Compatible Schema + 277 Kaggle Rows)
            </div>
            <div style={{ marginBottom: 8 }}>
              Demo: <code>demo@expensetracker.local</code> / <code>DemoUser@2026</code>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%', padding: '6px 10px', fontSize: '0.8rem' }}
              onClick={() => {
                setEmail('demo@expensetracker.local');
                setPassword('DemoUser@2026');
              }}
            >
              Fill Kaggle Demo Credentials
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Password</label>
            <div className="password-wrapper">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Remember me (30 days)</span>
            </label>
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-primary)',
                cursor: 'pointer',
                fontSize: '0.84rem',
              }}
            >
              Forgot password?
            </button>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In to Dashboard'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 18, fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
          Don&apos;t have an account?{' '}
          <Link to="/register" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
            Create one
          </Link>
        </p>
      </div>

      <Modal
        isOpen={forgotOpen}
        title="Password Recovery"
        onClose={() => setForgotOpen(false)}
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setForgotOpen(false)}>
            Understood
          </button>
        }
      >
        <p style={{ color: 'var(--color-text-secondary)' }}>
          Self-service email password recovery is scheduled for a future security phase. For local
          environments, reset the user&apos;s password hash directly in the Oracle <code>USERS</code>{' '}
          table or register a new user account.
        </p>
      </Modal>
    </div>
  );
}
