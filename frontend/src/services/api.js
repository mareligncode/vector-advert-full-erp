import axios from 'axios';

const rawEnvUrl = (import.meta.env.VITE_API_URL || import.meta.env.VITE_BASE_URL || '').replace(/\/+$/, '');

export const API_BASE_URL =
  import.meta.env.DEV && !import.meta.env.VITE_API_URL
    ? '/api'
    : rawEnvUrl
    ? rawEnvUrl.endsWith('/api')
      ? rawEnvUrl
      : `${rawEnvUrl}/api`
    : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    ...(API_BASE_URL.includes('ngrok') ? { 'ngrok-skip-browser-warning': 'true' } : {})
  }
});

// Attach JWT token to all requests if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('vector_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle unauthenticated 401 and Control Gate 503
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 503 && error.response.data?.code === 'SYSTEM_PAUSED') {
      window.dispatchEvent(
        new CustomEvent('vector:system-paused', {
          detail: error.response.data.message
        })
      );
    }
    if (error.response && error.response.status === 401) {
      // Clear token if unauthorized, except on login/register endpoints
      const url = error.config?.url || '';
      if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
        localStorage.removeItem('vector_token');
        localStorage.removeItem('vector_user');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
