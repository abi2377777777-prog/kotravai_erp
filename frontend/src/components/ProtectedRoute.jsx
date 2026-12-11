import { Navigate, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles, redirectTo = '/' }) {
  const { t } = useTranslation();
  const { isAuthenticated, user, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-earth-cream dark:bg-earth-charcoal gap-3">
        <div className="w-10 h-10 rounded-full border-4 border-earth-terracotta border-t-transparent animate-spin" />
        <p className="text-sm font-semibold text-stone-600 dark:text-stone-300">
          {t('common.loading')}
        </p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to={redirectTo} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
