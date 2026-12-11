import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { StatusBadge, SkeletonGrid } from '../../components/FeedbackStates';
import { formatCurrency } from '../../utils/format';

const COLORS = ['#C85A32', '#37498A', '#D99B16', '#2E6F40', '#7A4E2D'];

export default function CompanyAnalytics() {
  const { t } = useTranslation();
  const [requests, setRequests] = useState([]);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/stock-requests?limit=100'),
      api.get('/company/orders?limit=100'),
      api.get('/company/products?limit=100'),
    ])
      .then(([reqRes, ordRes, prodRes]) => {
        setRequests(reqRes.data.data || []);
        setOrders(ordRes.data.data || []);
        setProducts(prodRes.data.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SkeletonGrid count={4} />;

  const stockChartData = products.map((p) => ({
    name: p.nameEn.slice(0, 14),
    stock: p.stockQuantity,
  }));

  const statusCounts = {};
  [...requests, ...orders].forEach((entry) => {
    statusCounts[entry.status] = (statusCounts[entry.status] || 0) + 1;
  });
  const pieData = Object.entries(statusCounts).map(([name, value]) => ({ name, value }));

  const filterEntry = (entry) => {
    if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
    const d = new Date(entry.createdAt).toISOString().slice(0, 10);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  };

  const filteredRequests = requests.filter(filterEntry);
  const filteredOrders = orders.filter(filterEntry);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-extrabold">{t('company.nav.analytics')}</h1>
        <div className="flex flex-wrap gap-2 items-center">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field w-40 min-h-[38px] text-xs" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field w-40 min-h-[38px] text-xs" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-44 min-h-[38px] text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="placed">Placed</option>
            <option value="accepted">Accepted</option>
            <option value="partially_accepted">Partially Accepted</option>
            <option value="in_production">In Production</option>
            <option value="ready">Ready</option>
            <option value="delivered">Delivered</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <h3 className="font-bold text-sm mb-4">Product Stock Levels</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stockChartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="stock" fill="#37498A" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="font-bold text-sm mb-4">Requests & Orders Status Split</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={85} label>
                  {pieData.map((entry, index) => (
                    <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="glass-card p-5 space-y-3">
        <h3 className="font-bold text-sm">Raw Material Request History ({filteredRequests.length})</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {filteredRequests.map((r) => (
            <div key={r._id} className="flex items-center justify-between text-xs p-3 rounded-xl bg-stone-50 dark:bg-stone-900/50">
              <div>
                <span className="font-mono font-bold text-earth-indigo">{r.requestCode}</span> • {r.clusterId} cluster
                <div className="text-[11px] text-stone-400">{new Date(r.createdAt).toLocaleDateString()}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">{formatCurrency(r.totalAmount)}</span>
                <StatusBadge status={r.status} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
