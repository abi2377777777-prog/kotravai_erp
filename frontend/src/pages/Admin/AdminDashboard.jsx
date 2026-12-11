import { useEffect, useState } from 'react';
import { Building2, Users, ShoppingBag, Boxes } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import NavbarShell from '../../components/NavbarShell';
import StatCard from '../../components/StatCard';
import { SkeletonGrid } from '../../components/FeedbackStates';
import { CLUSTER_LIST } from '../../config/clusters';
import { formatCurrency, pickLangText } from '../../utils/format';

export default function AdminDashboard() {
  const { i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const [overview, setOverview] = useState(null);
  const [selectedCluster, setSelectedCluster] = useState('pottery');
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/overview')
      .then((res) => setOverview(res.data.data))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    api
      .get(`/admin/clusters/${selectedCluster}/snapshot`)
      .then((res) => setSnapshot(res.data.data))
      .catch(() => setSnapshot(null));
  }, [selectedCluster]);

  if (loading) {
    return (
      <NavbarShell brandSubtitle="Kottravai Super Admin" accentBgClass="from-stone-800 to-stone-950">
        <SkeletonGrid count={4} />
      </NavbarShell>
    );
  }

  return (
    <NavbarShell brandSubtitle="Kottravai Super Admin" accentBgClass="from-stone-800 to-stone-950">
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold">Kottravai AI — Super Admin Overview</h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Companies" value={overview?.counts?.companies || 0} icon={Building2} accentClass="from-earth-indigo to-blue-700" />
          <StatCard title="Company SKUs" value={overview?.counts?.companyProducts || 0} icon={Boxes} accentClass="from-earth-terracotta to-amber-700" />
          <StatCard title="Cluster Units" value={overview?.counts?.clusterUnits || 0} icon={Users} accentClass="from-amber-600 to-yellow-600" />
          <StatCard title="Customers" value={overview?.counts?.customers || 0} icon={ShoppingBag} accentClass="from-earth-forest to-emerald-700" />
        </div>

        {/* Cluster Inspector */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h2 className="font-extrabold text-base">Inspect Cluster Snapshot</h2>
            <div className="flex flex-wrap gap-2">
              {CLUSTER_LIST.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCluster(c.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                    selectedCluster === c.id ? `bg-gradient-to-r ${c.gradientClass} text-white` : 'btn-secondary min-h-[34px]'
                  }`}
                >
                  {pickLangText(c, lang)}
                </button>
              ))}
            </div>
          </div>

          {snapshot && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60">
                <div className="text-stone-400">Stock Resources</div>
                <div className="text-lg font-extrabold">{snapshot.stockItems?.length || 0}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60">
                <div className="text-stone-400">Production Batches</div>
                <div className="text-lg font-extrabold">{snapshot.production?.length || 0}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60">
                <div className="text-stone-400">Finance Entries</div>
                <div className="text-lg font-extrabold">{snapshot.payments?.length || 0}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60">
                <div className="text-stone-400">Quality Checks</div>
                <div className="text-lg font-extrabold">{snapshot.quality?.length || 0}</div>
              </div>
            </div>
          )}

          {overview?.productionByCluster?.length > 0 && (
            <div className="space-y-2 pt-2">
              <h3 className="text-xs font-bold uppercase text-stone-500">Production Revenue by Cluster</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {overview.productionByCluster.map((p) => (
                  <div key={p._id} className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/50 text-xs">
                    <div className="font-bold capitalize">{p._id}</div>
                    <div className="text-stone-500">Produced: {p.totalProduced} • Sold: {p.totalSold}</div>
                    <div className="font-extrabold text-earth-forest">{formatCurrency(p.totalRevenue)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </NavbarShell>
  );
}
