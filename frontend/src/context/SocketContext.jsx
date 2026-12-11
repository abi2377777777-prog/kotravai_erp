
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useAuth } from './AuthContext';
import api from '../services/api';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const { i18n } = useTranslation();
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    try {
      const res = await api.get('/notifications?limit=20', {
        skipToast: true,
      });
      setNotifications(res.data?.data?.notifications || []);
      setUnreadCount(res.data?.data?.unreadCount || 0);
    } catch {
      // ignore initial fetch error
    }
  }, [isAuthenticated]);

  const markAsRead = useCallback(async (id) => {
    try {
      await api.patch(
        `/notifications/${id}/read`,
        {},
        { skipToast: true }
      );

      setNotifications((prev) =>
        prev.map((n) =>
          n._id === id || n.id === id
            ? { ...n, isRead: true }
            : n
        )
      );

      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const socketUrl =
      import.meta.env.VITE_SOCKET_URL ||
      'https://kotravai-erp.onrender.com';

    const sock = io(socketUrl, {
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
    });

    sock.on('notification:new', (payload) => {
      const lang = i18n.language || 'en';
      const msg =
        payload?.messages?.[lang] ||
        payload?.messages?.en ||
        'New notification';

      toast.success(msg, { icon: '🔔' });

      setNotifications((prev) => [
        { ...payload, _id: payload.id, isRead: false },
        ...prev,
      ]);

      setUnreadCount((c) => c + 1);

      window.dispatchEvent(
        new CustomEvent('kottravai:notification', {
          detail: payload,
        })
      );
    });

    setSocket(sock);

    return () => {
      sock.disconnect();
      setSocket(null);
    };
  }, [isAuthenticated, token, i18n.language]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        notifications,
        unreadCount,
        fetchNotifications,
        markAsRead,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
