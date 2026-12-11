import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';

import { useTranslation } from 'react-i18next';
import api from '../services/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'kottravai_token';
const USER_KEY = 'kottravai_user';

function decodeJwtPayload(token) {
  try {
    const payload = token.split('.')[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    return JSON.parse(atob(payload));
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
    const stored = localStorage.getItem(TOKEN_KEY);

    if (stored && isTokenExpired(stored)) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return null;
    }

    return stored;
  });

  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem(USER_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [authLoading, setAuthLoading] = useState(true);

  const authVersion = useRef(0);

  const clearLocalSession = useCallback(() => {
    authVersion.current += 1;

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

    setToken(null);
    setUser(null);
  }, []);

  const loginSession = useCallback((newToken, userData) => {
    authVersion.current += 1;

    if (newToken) {
      if (isTokenExpired(newToken)) {
        clearLocalSession();
        return;
      }

      localStorage.setItem(TOKEN_KEY, newToken);
      setToken(newToken);
    }

    if (userData) {
      localStorage.setItem(
        USER_KEY,
        JSON.stringify(userData)
      );

      setUser(userData);
    }

    setAuthLoading(false);
  }, [clearLocalSession]);

  const logout = useCallback(async () => {
    try {
      await api.post(
        '/auth/logout',
        {},
        {
          skipToast: true,
          skipUnauthorizedEvent: true,
        }
      );
    } catch (error) {
      console.error('Logout request failed:', error.message);
    } finally {
      clearLocalSession();
    }
  }, [clearLocalSession]);

  const updateUserState = useCallback((updatedFields) => {
    setUser((previous) => {
      if (!previous) return updatedFields;

      const updated = {
        ...previous,
        ...updatedFields,
      };

      localStorage.setItem(
        USER_KEY,
        JSON.stringify(updated)
      );

      return updated;
    });
  }, []);

  // Restore the existing session.
  useEffect(() => {
    let active = true;
    const requestVersion = authVersion.current;

    async function restoreSession() {
      try {
        const response = await api.get('/auth/me', {
          skipToast: true,
          skipUnauthorizedEvent: true,
        });

        if (
          active &&
          requestVersion === authVersion.current &&
          response.data?.data
        ) {
          const restoredUser = response.data.data;

          setUser(restoredUser);

          localStorage.setItem(
            USER_KEY,
            JSON.stringify(restoredUser)
          );
        }
      } catch (error) {
        if (
          active &&
          requestVersion === authVersion.current
        ) {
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

  // Handle expired tokens and unauthorized requests.
  useEffect(() => {
    const handleUnauthorized = () => {
      clearLocalSession();
    };

    window.addEventListener(
      'kottravai:unauthorized',
      handleUnauthorized
    );

    let timer;

    if (token) {
      const payload = decodeJwtPayload(token);

      if (payload?.exp) {
        const remaining =
          payload.exp * 1000 - Date.now();

        if (remaining <= 0) {
          clearLocalSession();
        } else {
          timer = setTimeout(
            clearLocalSession,
            Math.min(remaining, 2147483647)
          );
        }
      }
    }

    return () => {
      window.removeEventListener(
        'kottravai:unauthorized',
        handleUnauthorized
      );

      if (timer) clearTimeout(timer);
    };
  }, [token, clearLocalSession]);

  const changeLanguage = useCallback(
    async (lang) => {
      localStorage.setItem('kottravai_lang', lang);

      await i18n.changeLanguage(lang);

      if (user) {
        try {
          await api.patch(
            '/auth/language',
            { preferredLanguage: lang },
            { skipToast: true }
          );
        } catch (error) {
          console.error(
            'Language update failed:',
            error.message
          );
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

