import { Outlet } from 'react-router-dom';
import { Home, Boxes, CalendarCheck2, Wallet, FileSpreadsheet, ClipboardList, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import NavbarShell from '../../components/NavbarShell';
import { ClusterThemeProvider } from '../../context/ClusterThemeContext';
import { useAuth } from '../../context/AuthContext';
import { getClusterMeta } from '../../config/clusters';
import { pickLangText } from '../../utils/format';

export default function ErpLayout() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const lang = i18n.language || 'en';
  const clusterMeta = getClusterMeta(user?.clusterId);

  const navItems = [
    { to: '/erp', end: true, label: t('erp.nav.home'), icon: Home },
    { to: '/erp/stock', label: t('erp.nav.stock'), icon: Boxes },
    { to: '/erp/attendance', label: t('erp.nav.attendance'), icon: CalendarCheck2 },
    { to: '/erp/payment', label: t('erp.nav.payment'), icon: Wallet },
    { to: '/erp/report', label: t('erp.nav.report'), icon: FileSpreadsheet },
    { to: '/erp/orders', label: t('erp.nav.orders'), icon: ClipboardList },
    { to: '/erp/quality', label: t('erp.nav.quality'), icon: ShieldCheck },
  ];

  return (
    <ClusterThemeProvider clusterId={user?.clusterId}>
      <NavbarShell
        brandSubtitle={`${pickLangText(clusterMeta, lang)} • ${user?.unitName || ''}`}
        navItems={navItems}
        accentBgClass={clusterMeta.gradientClass}
      >
        <Outlet />
      </NavbarShell>
    </ClusterThemeProvider>
  );
}
