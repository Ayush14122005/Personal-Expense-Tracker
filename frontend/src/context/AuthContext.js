import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  checkHealth,
  login as loginApi,
  logout as logoutApi,
  register as registerApi,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('pet_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch (_e) {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('pet_auth_token'));
  const [health, setHealth] = useState({
    checked: false,
    apiOnline: false,
    dbConnected: false,
    dbMode: 'oracle',
    message: 'Checking backend connection...',
  });

  const refreshHealth = useCallback(async () => {
    try {
      const res = await checkHealth();
      setHealth({
        checked: true,
        apiOnline: true,
        dbConnected: Boolean(res?.database?.connected),
        dbMode: res?.database?.mode || 'oracle',
        message: res?.database?.message || 'Backend API online',
      });
    } catch (err) {
      setHealth({
        checked: true,
        apiOnline: false,
        dbConnected: false,
        dbMode: 'oracle',
        message: err.message || 'Backend API unreachable',
      });
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    const handleUnauthorized = () => {
      setUser(null);
      setToken(null);
    };
    window.addEventListener('pet:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('pet:unauthorized', handleUnauthorized);
  }, [refreshHealth]);

  const persistSession = (sessionData) => {
    if (sessionData.token) {
      localStorage.setItem('pet_auth_token', sessionData.token);
      setToken(sessionData.token);
    }
    localStorage.setItem('pet_auth_user', JSON.stringify(sessionData.user));
    setUser(sessionData.user);
  };

  const login = async (credentials) => {
    const data = await loginApi(credentials);
    persistSession(data);
    return data;
  };

  const register = async (payload) => {
    const data = await registerApi(payload);
    persistSession(data);
    return data;
  };

  const logout = async () => {
    try {
      await logoutApi();
    } catch (_e) {
      // Clear local session state even if server is unreachable
    } finally {
      localStorage.removeItem('pet_auth_token');
      localStorage.removeItem('pet_auth_user');
      setToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        health,
        refreshHealth,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
