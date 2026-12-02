import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('vector_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem('vector_token') || null);
  const [loading, setLoading] = useState(true);

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('vector_token');
    localStorage.removeItem('vector_user');
  };

  // Validate session on load (and auto-authenticate inside Telegram Mini App)
  useEffect(() => {
    const getTelegramInitData = () => {
      if (window.Telegram?.WebApp?.initData) {
        return window.Telegram.WebApp.initData;
      }
      try {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        return hashParams.get('tgWebAppData') || '';
      } catch {
        return '';
      }
    };

    const checkAuth = async () => {
      let authenticated = false;
      const storedToken = localStorage.getItem('vector_token');

      if (storedToken) {
        try {
          const res = await authService.getMe();
          if (res.success && res.data) {
            setUser(res.data);
            localStorage.setItem('vector_user', JSON.stringify(res.data));
            authenticated = true;
          } else {
            logout();
          }
        } catch {
          logout();
        }
      }

      if (!authenticated) {
        const tgInitData = getTelegramInitData();
        if (tgInitData) {
          try {
            window.Telegram?.WebApp?.ready?.();
            window.Telegram?.WebApp?.expand?.();
            const res = await authService.loginWithTelegramWebApp(tgInitData);
            if (res.success && res.data?.token) {
              const { token: receivedToken, ...userData } = res.data;
              setToken(receivedToken);
              setUser(userData);
              localStorage.setItem('vector_token', receivedToken);
              localStorage.setItem('vector_user', JSON.stringify(userData));
            }
          } catch (err) {
            console.warn('Telegram Mini App auto-auth skipped:', err.response?.data?.message || err.message);
          }
        }
      }

      setLoading(false);
    };

    checkAuth();
  }, []);

  const login = async (email, password) => {
    const res = await authService.login(email, password);
    if (res.success && res.data) {
      const { token: receivedToken, ...userData } = res.data;
      setToken(receivedToken);
      setUser(userData);
      localStorage.setItem('vector_token', receivedToken);
      localStorage.setItem('vector_user', JSON.stringify(userData));
    }
    return res;
  };

  const register = async (email, password, roles) => {
    const res = await authService.register(email, password, roles);
    // Only auto-login if the creator was not already logged in (e.g. first system bootstrap user)
    if (!token && res.success && res.data && res.data.token) {
      const { token: receivedToken, ...userData } = res.data;
      setToken(receivedToken);
      setUser(userData);
      localStorage.setItem('vector_token', receivedToken);
      localStorage.setItem('vector_user', JSON.stringify(userData));
    }
    return res;
  };

  const changePassword = async (currentPassword, newPassword, confirmPassword) => {
    const res = await authService.changePassword(currentPassword, newPassword, confirmPassword);
    if (res.success && res.data) {
      const { token: receivedToken, ...userData } = res.data;
      if (receivedToken) {
        setToken(receivedToken);
        localStorage.setItem('vector_token', receivedToken);
      }
      setUser(userData);
      localStorage.setItem('vector_user', JSON.stringify(userData));
    }
    return res;
  };

  const refreshUser = async () => {
    try {
      const res = await authService.getMe();
      if (res.success && res.data) {
        setUser(res.data);
        localStorage.setItem('vector_user', JSON.stringify(res.data));
      }
      return res;
    } catch (err) {
      console.error('Failed to refresh user:', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        loading,
        login,
        register,
        changePassword,
        logout,
        refreshUser,
        forgotPassword: authService.forgotPassword,
        resetPassword: authService.resetPassword
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
