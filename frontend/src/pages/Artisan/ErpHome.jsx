import { useEffect, useState, useCallback } from 'react';
import { Boxes, Users, TrendingUp, ShieldAlert, AlertTriangle, Bell, ClipboardList, Factory } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useClusterTheme } from '../../context/ClusterThemeContext';
import { useSocket } from '../../context/SocketContext';
import StatCard from '../../components/StatCard';
import ClusterIcon from '../../components/ClusterIcon';
import { SkeletonGrid } from '../../components/FeedbackStates';
import { formatCurrency, pickLangText } from '../../utils/format';

export default function ErpHome() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const cluster = useClusterTheme();
  const { notifications } = useSocket();

  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [stockData, setStockData] = useState(null);
  const [production, setProduction] = useState([]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, stockRes, prodRes] = await Promise.all([
        api.get('/erp/dashboard'),
        api.get('/erp/stock'),
        api.get('/erp/production?limit=20'),
      ]);
      setDashboard(dashRes.data.data);
      setStockData(stockRes.data.data);
      setProduction(prodRes.data.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
    const onNotif = () => loadOverview();
    window.addEventListener('kottravai:notification', onNotif);
    return () => window.removeEventListener('kottravai:notification', onNotif);
  }, [loadOverview]);

  if (loading) return <SkeletonGrid count={4} />;

  const lowStockItems = dashboard?.lowStockItems || [];

  const categoryChartData = (stockData?.groupedByCategory || []).map((cat) => ({
    name: pickLangText(cat, lang).slice(0, 14),
    cost: cat.totalCost,
  }));

  const prodChartData = production.slice(0, 6).map((p) => ({
    name: pickLangText(p, lang, 'productNameEn', 'productNameTa').slice(0, 12),
    produced: p.quantityProduced,
    sold: p.quantitySold,
  }));

  const monthlyPerf = dashboard?.monthlyPerformance || [];

  return (
    <div className="space-y-6">
      {/* Cluster Welcome Banner */}
      <div className={`glass-card p-5 border-l-4 ${cluster.borderAccent} flex items-center justify-between gap-4 flex-wrap`}>
        <div className="flex items-center gap-3.5">
          <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${cluster.gradientClass} text-white flex items-center justify-center shadow-md`}>
            <ClusterIcon clusterId={cluster.id} className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold">{pickLangText(cluster, lang)}</h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {pickLangText(cluster, lang, 'descEn', 'descTa')}
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-stone-500">{t('erp.stock.costPerUnit')}</div>
          <div className="text-xl font-extrabold text-earth-terracotta">
            {formatCurrency(stockData?.summary?.costPerUnit || 0)} / {lang === 'ta' ? cluster.outputUnitTa : cluster.outputUnitEn}
          </div>
        </div>
      </div>

      {/* Row 1 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('erp.home.totalEmployees')}
          value={dashboard?.totalEmployees ?? 0}
          subtitle={`${t('erp.home.todayAttendance')}: ${dashboard?.todayAttendance?.present ?? 0} P / ${dashboard?.todayAttendance?.halfDay ?? 0} H / ${dashboard?.todayAttendance?.absent ?? 0} A`}
          icon={Users}
          accentClass="from-earth-indigo to-blue-700"
        />
        <StatCard
          title={t('erp.home.totalResources')}
          value={dashboard?.totalResources ?? 0}
          subtitle={`${t('erp.home.totalStockValue')}: ${formatCurrency(stockData?.summary?.grandTotalCost || 0)}`}
          icon={Boxes}
          accentClass={cluster.gradientClass}
        />
        <StatCard
          title={t('erp.home.productsManufactured')}
          value={dashboard?.productsManufactured ?? 0}
          subtitle={`${t('erp.home.productsSold')}: ${dashboard?.productsSold ?? 0}`}
          icon={Factory}
          accentClass="from-amber-600 to-orange-700"
        />
        <StatCard
          title={t('erp.home.pendingOrders')}
          value={dashboard?.pendingOrders ?? 0}
          subtitle={`${t('erp.home.completedOrders')}: ${dashboard?.completedOrders ?? 0}`}
          icon={ClipboardList}
          accentClass="from-teal-600 to-emerald-700"
        />
      </div>

      {/* Row 2 Finance & Quality KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('erp.home.totalIncome')}
          value={formatCurrency(dashboard?.totalIncome ?? 0)}
          icon={TrendingUp}
          accentClass="from-earth-forest to-emerald-700"
        />
        <StatCard
          title={t('erp.home.totalExpenditure')}
          value={formatCurrency(dashboard?.totalExpenditure ?? 0)}
          accentClass="from-amber-600 to-rose-600"
        />
        <StatCard
          title={t('erp.home.netProfitLoss')}
          value={formatCurrency(dashboard?.netProfitLoss ?? 0)}
          icon={TrendingUp}
          accentClass={(dashboard?.netProfitLoss ?? 0) >= 0 ? 'from-earth-forest to-emerald-700' : 'from-rose-600 to-red-700'}
        />
        <StatCard
          title={t('erp.home.defectRate')}
          value={`${dashboard?.defectRatePercent ?? 0}%`}
          icon={ShieldAlert}
          accentClass="from-amber-500 to-orange-600"
        />
      </div>

      {/* Low Stock Alerts & Recent Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card p-4 border-l-4 border-l-amber-500 bg-amber-50/70 dark:bg-amber-950/20">
          <div className="flex items-center gap-2 font-bold text-sm text-amber-900 dark:text-amber-300 mb-2">
            <AlertTriangle className="w-4 h-4" />
            <span>{t('erp.home.lowStockAlerts')} ({lowStockItems.length})</span>
          </div>
          {lowStockItems.length === 0 ? (
            <p className="text-xs text-stone-500">All cluster stock quantities are healthy.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {lowStockItems.map((item) => (
                <span key={item._id} className="px-3 py-1 rounded-full text-xs font-semibold bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-800">
                  {pickLangText(item, lang)}: {item.quantity} {item.unit}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className={`glass-card p-4 border-l-4 ${cluster.borderAccent}`}>
          <div className="flex items-center gap-2 font-bold text-sm mb-2">
            <Bell className="w-4 h-4 text-earth-terracotta" />
            <span>{t('common.notifications')}</span>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-stone-500">{t('common.allCaughtUp')}</p>
          ) : (
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {notifications.slice(0, 4).map((n) => (
                <div key={n._id || n.id} className="text-xs px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-stone-900/60">
                  {n.messages?.[lang] || n.messages?.en}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card p-5">
          <h3 className="font-bold text-sm mb-4">{t('erp.home.stockByCategory')}</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="cost" fill={cluster.accentHex} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="font-bold text-sm mb-4">{t('erp.home.productionVsSales')}</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={prodChartData}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="produced" fill="#37498A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="sold" fill="#2E6F40" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="font-bold text-sm mb-4">{t('erp.home.monthlyPerformance')}</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyPerf}>
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="income" fill="#2E6F40" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenditure" fill="#C85A32" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
