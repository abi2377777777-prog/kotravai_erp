import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../services/api';

const AuthContext = createContext(null);

function decodeJwtPayload(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

function isTokenExpired(token) {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return false;
  return Date.now() >= payload.exp * 1000;
}

export function AuthProvider({ children }) {
  const { i18n } = useTranslation();
  const [token, setToken] = useState(() => {
    const stored = localStorage.getItem('kottravai_token');
    if (stored && isTokenExpired(stored)) {
      localStorage.removeItem('kottravai_token');
      localStorage.removeItem('kottravai_user');
      return null;
    }
    return stored;
  });

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const clearLocalSession = useCallback(() => {
    localStorage.removeItem('kottravai_token');
    localStorage.removeItem('kottravai_user');
    setToken(null);
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout', {}, { skipToast: true, skipUnauthorizedEvent: true });
    } catch {
      // ignore network errors during logout
    } finally {
      clearLocalSession();
    }
  }, [clearLocalSession]);

  const loginSession = useCallback((newToken, userData) => {
    if (newToken) {
      localStorage.setItem('kottravai_token', newToken);
      setToken(newToken);
    } else {
      localStorage.removeItem('kottravai_token');
      setToken(null);
    }
    setUser(userData);
  }, []);

  const updateUserState = useCallback((updatedFields) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : updatedFields));
  }, []);

  // Verify existing HttpOnly cookie or Bearer session on mount / browser refresh
  useEffect(() => {
    let active = true;
    async function restoreSession() {
      setAuthLoading(true);
      try {
        const res = await api.get('/auth/me', {
          skipToast: true,
          skipUnauthorizedEvent: true,
        });
        if (active && res.data?.data) {
          setUser(res.data.data);
        }
      } catch {
        if (active) {
          clearLocalSession();
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [clearLocalSession]);

  // Auto-logout on JWT expiry or 401 from API
  useEffect(() => {
    const onUnauthorized = () => clearLocalSession();
    window.addEventListener('kottravai:unauthorized', onUnauthorized);

    let timer = null;
    if (token) {
      const payload = decodeJwtPayload(token);
      if (payload?.exp) {
        const msUntilExpiry = payload.exp * 1000 - Date.now();
        if (msUntilExpiry <= 0) {
          clearLocalSession();
        } else {
          timer = setTimeout(clearLocalSession, Math.min(msUntilExpiry, 2147483647));
        }
      }
    }

    return () => {
      window.removeEventListener('kottravai:unauthorized', onUnauthorized);
      if (timer) clearTimeout(timer);
    };
  }, [token, clearLocalSession]);

  const changeLanguage = useCallback(
    async (lang) => {
      localStorage.setItem('kottravai_lang', lang);
      await i18n.changeLanguage(lang);
      if (user) {
        try {
          await api.patch('/auth/language', { preferredLanguage: lang }, { skipToast: true });
        } catch {
          // ignore if offline or unauthenticated
        }
      }
    },
    [i18n, user]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        authLoading,
        isAuthenticated: Boolean(user),
        loginSession,
        updateUserState,
        logout,
        changeLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
