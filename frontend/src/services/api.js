import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pet_auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('pet_auth_user')) {
      localStorage.removeItem('pet_auth_token');
      localStorage.removeItem('pet_auth_user');
      window.dispatchEvent(new Event('pet:unauthorized'));
    }

    if (!error.response) {
      return Promise.reject(
        new Error('Network error: unable to reach the backend server. Confirm it is running.')
      );
    }

    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected server error occurred.';
    return Promise.reject(new Error(message));
  }
);

export default api;
