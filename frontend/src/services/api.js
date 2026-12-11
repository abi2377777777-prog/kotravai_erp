
import axios from 'axios';
import toast from 'react-hot-toast';
import i18n from '../i18n';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('kottravai_token');

    config.headers = config.headers || {};

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const lang =
      localStorage.getItem('kottravai_lang') ||
      i18n.language ||
      'en';

    config.headers['Accept-Language'] = lang;

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data;

    const lang =
      localStorage.getItem('kottravai_lang') ||
      i18n.language ||
      'en';

    if (
      status === 401 &&
      !error.config?.skipUnauthorizedEvent
    ) {
      localStorage.removeItem('kottravai_token');
      localStorage.removeItem('kottravai_user');

      window.dispatchEvent(
        new Event('kottravai:unauthorized')
      );
    }

    const message =
      data?.messages?.[lang] ||
      data?.message ||
      error.message ||
      'Request failed';

    if (!error.config?.skipToast) {
      toast.error(message);
    }

    return Promise.reject(error);
  }
);

export default api;
