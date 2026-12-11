import { Outlet } from 'react-router-dom';
import { LayoutDashboard, Inbox, BarChart3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import NavbarShell from '../../components/NavbarShell';
import { useAuth } from '../../context/AuthContext';

export default function CompanyLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const navItems = [
    { to: '/company', end: true, label: t('company.nav.dashboard'), icon: LayoutDashboard },
    { to: '/company/requests', label: t('company.nav.requests'), icon: Inbox },
    { to: '/company/analytics', label: t('company.nav.analytics'), icon: BarChart3 },
  ];

  return (
    <NavbarShell
      brandSubtitle={`${user?.companyCode || ''} • ${user?.name || ''}`}
      navItems={navItems}
      accentBgClass="from-earth-indigo to-blue-700"
    >
      <Outlet />
    </NavbarShell>
  );
}
