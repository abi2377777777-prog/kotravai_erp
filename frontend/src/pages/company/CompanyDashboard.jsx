import { useEffect, useState, useCallback } from 'react';
import { Package, Plus, Edit3, Boxes, IndianRupee, Building2, Inbox, ShoppingCart } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { CLUSTER_LIST } from '../../config/clusters';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import { StatusBadge } from '../../components/FeedbackStates';
import { formatCurrency, pickLangText } from '../../utils/format';

export default function CompanyDashboard() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';

  const [company, setCompany] = useState(null);
  const [products, setProducts] = useState([]);
  const [dashStats, setDashStats] = useState(null);
  const [monthlyRevenue, setMonthlyRevenue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const { register, handleSubmit, reset } = useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [profRes, dashRes] = await Promise.all([
        api.get('/company/profile'),
        api.get('/company/dashboard'),
      ]);
      setCompany(profRes.data.data.company);
      setProducts(profRes.data.data.products || []);
      setDashStats(dashRes.data.data.stats);
      setMonthlyRevenue(dashRes.data.data.monthlyRevenue || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const onNotif = () => loadData();
    window.addEventListener('kottravai:notification', onNotif);
    return () => window.removeEventListener('kottravai:notification', onNotif);
  }, [loadData]);

  const openAdd = () => {
    setEditingProduct(null);
    reset({
      name: '',
      description: '',
      category: 'clay',
      clusterId: 'pottery',
      unit: 'kg',
      price: '',
      stockQuantity: '',
      image: '',
      isRawMaterial: true,
    });
    setShowForm(true);
  };

  const openEdit = (prod) => {
    setEditingProduct(prod);
    reset({
      name: lang === 'ta' ? prod.nameTa : prod.nameEn,
      description: lang === 'ta' ? prod.descriptionTa : prod.descriptionEn,
      category: lang === 'ta' ? (prod.categoryTa || prod.category) : prod.category,
      clusterId: prod.clusterId || 'pottery',
      unit: prod.unit,
      price: prod.price,
      stockQuantity: prod.stockQuantity,
      image: prod.image || '',
      isRawMaterial: Boolean(prod.isRawMaterial),
    });
    setShowForm(true);
  };

  const onSaveProduct = async (values) => {
    // Send ONLY the active language value; backend auto-translates the counterpart!
    const payload = {
      nameEn: lang === 'en' ? values.name : undefined,
      nameTa: lang === 'ta' ? values.name : undefined,
      descriptionEn: lang === 'en' ? values.description : undefined,
      descriptionTa: lang === 'ta' ? values.description : undefined,
      category: values.category,
      clusterId: values.clusterId || null,
      unit: values.unit,
      price: Number(values.price),
      stockQuantity: Number(values.stockQuantity),
      image: values.image,
      isRawMaterial: Boolean(values.isRawMaterial),
    };

    if (editingProduct) {
      const res = await api.patch(`/company/products/${editingProduct._id}`, payload);
      toast.success(res.data.message);
    } else {
      const res = await api.post('/company/products', payload);
      toast.success(res.data.message);
    }
    setShowForm(false);
    loadData();
  };

  const columns = [
    {
      key: 'name',
      label: t('company.productNameEn'),
      accessor: (r) => `${r.nameEn} ${r.nameTa}`,
      render: (r) => (
        <div className="flex items-center gap-3">
          {r.image ? (
            <img src={r.image} alt={r.nameEn} className="w-10 h-10 rounded-lg object-cover border border-stone-200" />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-earth-indigo flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          )}
          <div>
            <div className="font-bold">{pickLangText(r, lang)}</div>
            <div className="text-xs text-stone-400">
              {r.clusterId ? `${r.clusterId} • ` : ''}{lang === 'ta' ? (r.categoryTa || r.category) : r.category}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      label: t('common.status'),
      render: (r) => <StatusBadge status={r.isRawMaterial ? 'raw_material' : 'finished_product'} />,
    },
    {
      key: 'price',
      label: t('common.price'),
      render: (r) => `${formatCurrency(r.price)} / ${r.unit}`,
    },
    {
      key: 'stockQuantity',
      label: t('company.stockQty'),
      render: (r) => (
        <span className={`font-bold ${r.stockQuantity < 25 ? 'text-rose-600' : 'text-earth-forest'}`}>
          {r.stockQuantity} {r.unit}
        </span>
      ),
    },
    {
      key: 'actions',
      label: t('common.actions'),
      render: (r) => (
        <button type="button" onClick={() => openEdit(r)} className="btn-secondary min-h-[36px] px-3 py-1 text-xs">
          <Edit3 className="w-3.5 h-3.5" />
          <span>{t('company.editProduct')}</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {company && (
        <div className="glass-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-earth-indigo">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-earth-indigo to-blue-700 text-white flex items-center justify-center shrink-0 overflow-hidden">
              {company.logo ? (
                <img src={company.logo} alt={company.name} className="w-full h-full object-cover" />
              ) : (
                <Building2 className="w-7 h-7" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-indigo-100 dark:bg-indigo-950 text-earth-indigo dark:text-indigo-300">
                  {company.companyCode}
                </span>
                <span className="text-xs text-stone-500">GST: {company.gstNumber}</span>
              </div>
              <h1 className="text-2xl font-extrabold mt-1">{company.name}</h1>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                {company.email} • {company.phone} • {company.address}
              </p>
              {company.description && (
                <p className="text-sm text-stone-600 dark:text-stone-300 mt-2">{company.description}</p>
              )}
            </div>
          </div>
          <button type="button" onClick={openAdd} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" />
            <span>{t('company.addProduct')}</span>
          </button>
        </div>
      )}

      {/* Real Company KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Products" value={dashStats?.totalProducts ?? products.length} subtitle={`Stock: ${(dashStats?.totalStock || 0).toLocaleString()} units`} icon={Boxes} accentClass="from-earth-indigo to-blue-700" />
        <StatCard title={t('company.pendingRequestsCount')} value={dashStats?.pendingRequests ?? 0} subtitle={`Accepted: ${dashStats?.acceptedRequests ?? 0} • Rejected: ${dashStats?.rejectedRequests ?? 0}`} icon={Inbox} accentClass="from-amber-600 to-orange-700" />
        <StatCard title={t('company.monthlyRevenue')} value={formatCurrency(dashStats?.materialSupplyRevenue ?? dashStats?.totalRevenue ?? 0)} subtitle="Raw material supply" icon={IndianRupee} accentClass="from-earth-forest to-emerald-700" />
      </div>

      {monthlyRevenue.length > 0 && (
        <div className="glass-card p-5">
          <h3 className="font-bold text-sm mb-3">{t('company.monthlyRevenue')}</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRevenue}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#2E6F40" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Language-Dependent Single-Input Add/Edit Product Form */}
      {showForm && (
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-lg font-extrabold">
            {editingProduct ? t('company.editProduct') : t('company.addProduct')}
          </h2>
          <form onSubmit={handleSubmit(onSaveProduct)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">{t('company.productNameSingle')}</label>
              <input className="input-field" {...register('name', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('company.assignedCluster')}</label>
              <select className="input-field" {...register('clusterId')}>
                {CLUSTER_LIST.map((c) => (
                  <option key={c.id} value={c.id}>{pickLangText(c, lang)}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold mb-1">{t('company.productDescSingle')}</label>
              <input className="input-field" {...register('description')} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('company.category')}</label>
              <input className="input-field" placeholder="clay / weaving / foods / woodworks" {...register('category', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('common.unit')}</label>
              <input className="input-field" placeholder="kg / litre / piece" {...register('unit', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('common.price')} (₹)</label>
              <input type="number" step="0.01" className="input-field" {...register('price', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('company.stockQty')}</label>
              <input type="number" step="0.01" className="input-field" {...register('stockQuantity', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('company.imageUrl')}</label>
              <input className="input-field" placeholder="/images/clusters/pottery.jpg" {...register('image')} />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input id="isRawMat" type="checkbox" className="w-4 h-4 accent-earth-indigo" {...register('isRawMaterial')} />
              <label htmlFor="isRawMat" className="text-xs font-bold">{t('company.isRawMaterial')}</label>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
                {t('common.cancel')}
              </button>
              <button type="submit" className="btn-primary">
                {t('common.save')}
              </button>
            </div>
          </form>
        </div>
      )}

      <DataTable columns={columns} rows={products} loading={loading} />
    </div>
  );
}
