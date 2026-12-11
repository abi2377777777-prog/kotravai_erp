import { useEffect, useState, useCallback } from 'react';
import {
  Building2,
  ShoppingBag,
  CheckCircle2,
  Plus,
  Minus,
  Truck,
  Clock,
  AlertCircle,
  User,
  KeyRound,
  LogOut,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { CLUSTER_LIST, getClusterMeta } from '../../config/clusters';
import NavbarShell from '../../components/NavbarShell';
import AddressLocationPicker from '../../components/AddressLocationPicker';
import PasswordInput from '../../components/PasswordInput';
import { StatusBadge, SkeletonGrid, EmptyState } from '../../components/FeedbackStates';
import { celebrateSuccess, formatCurrency, pickLangText } from '../../utils/format';

const TIMELINE_STEPS = [
  { key: 'placed', labelEn: 'Placed', labelTa: 'à®ªà®¤à®¿à®µà¯' },
  { key: 'accepted', labelEn: 'Accepted', labelTa: 'à®à®±à¯à®•à®ªà¯à®ªà®Ÿà¯à®Ÿà®¤à¯' },
  { key: 'in_production', labelEn: 'In Production', labelTa: 'à®‰à®±à¯à®ªà®¤à¯à®¤à®¿à®¯à®¿à®²à¯' },
  { key: 'ready', labelEn: 'Ready', labelTa: 'à®¤à®¯à®¾à®°à¯' },
  { key: 'out_for_delivery', labelEn: 'Out for Delivery', labelTa: 'à®µà®¿à®¨à®¿à®¯à¯‹à®•à®¤à¯à®¤à®¿à®²à¯' },
  { key: 'delivered', labelEn: 'Delivered', labelTa: 'à®µà®´à®™à¯à®•à®ªà¯à®ªà®Ÿà¯à®Ÿà®¤à¯' },
];

export default function CustomerPortal() {
  const { t, i18n } = useTranslation();
  const { user, updateUserState, logout } = useAuth();
  const navigate = useNavigate();
  const lang = i18n.language || 'en';

  const [activeTab, setActiveTab] = useState('shop'); // 'shop' | 'orders' | 'profile'
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [clusterFilter, setClusterFilter] = useState('all');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({});
  const [estimate, setEstimate] = useState(null);
  const [shippingAddress, setShippingAddress] = useState(user?.address || '');
  const [orderNotes, setOrderNotes] = useState('');
  const [orders, setOrders] = useState([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  // Customer Profile state (no Customer ID anywhere)
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Sync saved customer address & profile from authenticated user
  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        address: user.address || '',
      });
      setShippingAddress((prev) => prev || user.address || '');
    }
  }, [user]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [compRes, ordRes, profRes] = await Promise.all([
        api.get('/companies?limit=30'),
        api.get('/customer/orders?limit=30'),
        api.get('/customer/profile', { skipToast: true }),
      ]);
      setCompanies(compRes.data.data || []);
      setOrders(ordRes.data.data || []);
      const freshProfile = profRes.data?.data;
      if (freshProfile) {
        updateUserState(freshProfile);
        setProfileForm({
          name: freshProfile.name || '',
          email: freshProfile.email || '',
          phone: freshProfile.phone || '',
          address: freshProfile.address || '',
        });
        setShippingAddress((prev) => prev || freshProfile.address || '');
      }
    } finally {
      setLoading(false);
    }
  }, [updateUserState]);

  useEffect(() => {
    loadInitial();
    const onNotif = () => {
      api.get('/customer/orders?limit=30').then((r) => setOrders(r.data.data || []));
    };
    window.addEventListener('kottravai:notification', onNotif);
    return () => window.removeEventListener('kottravai:notification', onNotif);
  }, [loadInitial]);

  const handleSelectCompany = async (company) => {
    setSelectedCompany(company);
    setCart({});
    setEstimate(null);
    const res = await api.get(`/companies/${company._id}?isRawMaterial=false`);
    let list = res.data.data.products || [];
    if (list.length === 0) {
      const allRes = await api.get(`/companies/${company._id}`);
      list = allRes.data.data.products || [];
    }
    setProducts(list);
  };

  const updateCartQty = (product, delta) => {
    setCart((prev) => {
      const nextQty = Math.max(0, Math.min(product.stockQuantity, (prev[product._id] || 0) + delta));
      const updated = { ...prev };
      if (nextQty === 0) delete updated[product._id];
      else updated[product._id] = nextQty;
      return updated;
    });
  };

  useEffect(() => {
    const items = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }));
    if (!selectedCompany || items.length === 0) {
      setEstimate(null);
      return;
    }
    api
      .post('/customer/orders/estimate', { companyId: selectedCompany._id, items }, { skipToast: true })
      .then((res) => setEstimate(res.data.data))
      .catch(() => setEstimate(null));
  }, [cart, selectedCompany]);

  const handlePlaceOrder = async () => {
    const items = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }));
    if (!selectedCompany || items.length === 0) return;
    if (!shippingAddress.trim()) {
      toast.error(t('customer.shippingAddress'));
      return;
    }

    const res = await api.post('/customer/orders', {
      companyId: selectedCompany._id,
      items,
      shippingAddress: shippingAddress.trim(),
      notes: orderNotes,
    });
    celebrateSuccess();
    toast.success(res.data.message);
    setCart({});
    setOrderNotes('');
    setEstimate(null);
    setActiveTab('orders');
    loadInitial();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.patch('/customer/profile', profileForm);
      const updated = res.data.data;
      updateUserState(updated);
      setShippingAddress(updated.address || '');
      toast.success(res.data.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await api.patch('/customer/password', passwordForm);
      toast.success(res.data.message);
      setPasswordForm({ currentPassword: '', newPassword: '' });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleCustomerLogout = async () => {
    await logout();
    navigate('/login/customer');
  };

  const visibleProducts =
    clusterFilter === 'all' ? products : products.filter((p) => p.clusterId === clusterFilter);

  if (loading) {
    return (
      <NavbarShell brandSubtitle={t('customer.title')} accentBgClass="from-earth-forest to-emerald-700">
        <SkeletonGrid count={4} />
      </NavbarShell>
    );
  }

  return (
    <NavbarShell brandSubtitle={user?.name || t('customer.title')} accentBgClass="from-earth-forest to-emerald-700">
      <div className="space-y-6">
        {/* Header & Customer Portal Navigation Tabs */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-extrabold">{t('customer.title')}</h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {user?.name} • {user?.email}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
                activeTab === 'shop'
                  ? 'bg-gradient-to-r from-earth-forest to-emerald-700 text-white shadow-sm'
                  : 'btn-secondary'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t('customer.shopAndOrder')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
                activeTab === 'orders'
                  ? 'bg-gradient-to-r from-earth-forest to-emerald-700 text-white shadow-sm'
                  : 'btn-secondary'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>{t('customer.myOrders')} ({orders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
                activeTab === 'profile'
                  ? 'bg-gradient-to-r from-earth-forest to-emerald-700 text-white shadow-sm'
                  : 'btn-secondary'
              }`}
            >
              <User className="w-4 h-4" />
              <span>{t('customer.myProfile')}</span>
            </button>
          </div>
        </div>

        {/* TAB 1: SHOP & ORDER */}
        {activeTab === 'shop' && (
          <div className="space-y-8">
            <section className="space-y-3">
              <h2 className="text-base font-extrabold text-earth-forest dark:text-emerald-300">
                {t('customer.step1')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {companies.map((comp) => {
                  const active = selectedCompany?._id === comp._id;
                  return (
                    <button
                      key={comp._id}
                      type="button"
                      onClick={() => handleSelectCompany(comp)}
                      className={`glass-card p-5 text-left transition-all ${
                        active ? 'ring-2 ring-earth-forest bg-emerald-50/50 dark:bg-emerald-950/20' : 'hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-earth-forest flex items-center justify-center shrink-0 overflow-hidden">
                          {comp.logo ? (
                            <img
                              src={comp.logo}
                              alt={comp.name}
                              className="w-full h-full object-cover"
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                            />
                          ) : (
                            <Building2 className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono font-bold text-stone-400">{comp.companyCode}</div>
                          <div className="font-extrabold text-base truncate">{comp.name}</div>
                          <p className="text-xs text-stone-500 line-clamp-2 mt-1">{comp.description || comp.address}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {selectedCompany && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="text-base font-extrabold text-earth-forest dark:text-emerald-300">
                      {t('customer.step2')} — {selectedCompany.name}
                    </h2>
                    <select
                      value={clusterFilter}
                      onChange={(e) => setClusterFilter(e.target.value)}
                      className="input-field w-44 min-h-[36px] text-xs"
                    >
                      <option value="all">All Clusters</option>
                      {CLUSTER_LIST.map((c) => (
                        <option key={c.id} value={c.id}>{pickLangText(c, lang)}</option>
                      ))}
                    </select>
                  </div>

                  {visibleProducts.length === 0 ? (
                    <EmptyState />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {visibleProducts.map((prod) => {
                        const qty = cart[prod._id] || 0;
                        const clusterMeta = prod.clusterId ? getClusterMeta(prod.clusterId) : null;
                        return (
                          <div key={prod._id} className="glass-card overflow-hidden flex flex-col justify-between">
                            {prod.image && (
                              <img src={prod.image} alt={prod.nameEn} className="w-full h-36 object-cover" />
                            )}
                            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                              <div>
                                {clusterMeta && (
                                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border mb-1.5 ${clusterMeta.badgeClass}`}>
                                    {pickLangText(clusterMeta, lang)}
                                  </span>
                                )}
                                <div className="font-extrabold text-sm">{pickLangText(prod, lang)}</div>
                                {(prod.descriptionEn || prod.descriptionTa) && (
                                  <p className="text-[11px] text-stone-500 mt-1 line-clamp-2">
                                    {pickLangText(prod, lang, 'descriptionEn', 'descriptionTa')}
                                  </p>
                                )}
                                <div className="text-xs text-stone-500 mt-1.5 font-semibold">
                                  {formatCurrency(prod.price)} / {prod.unit} • Stock: {prod.stockQuantity}
                                </div>
                              </div>
                              <div className="flex items-center justify-between pt-2 border-t border-stone-200/60 dark:border-stone-800">
                                <span className="text-xs font-bold text-earth-forest">
                                  {qty > 0 ? formatCurrency(qty * prod.price) : ''}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(prod, -1)}
                                    className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center"
                                  >
                                    <Minus className="w-4 h-4" />
                                  </button>
                                  <span className="w-7 text-center font-extrabold text-sm">{qty}</span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(prod, 1)}
                                    className="w-9 h-9 rounded-xl bg-earth-forest text-white flex items-center justify-center"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 glass-card p-5 space-y-4 h-fit">
                  <h2 className="text-base font-extrabold flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5 text-earth-forest" />
                    <span>{t('customer.step3')}</span>
                  </h2>

                  {estimate ? (
                    <div className="space-y-3">
                      {estimate.cluster && (
                        <div className="text-xs px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 font-semibold">
                          Routed to Artisan Cluster: <strong>{pickLangText(estimate.cluster, lang)}</strong>
                        </div>
                      )}
                      <div className="space-y-1.5 text-xs">
                        {estimate.items.map((it) => (
                          <div key={it.productId} className="flex justify-between">
                            <span>{pickLangText(it, lang)} × {it.quantity}</span>
                            <span className="font-bold">{formatCurrency(it.lineTotal)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="pt-2 border-t border-stone-200 dark:border-stone-800 flex justify-between items-center">
                        <span className="text-sm font-bold">{t('customer.estimateTotal')}</span>
                        <span className="text-2xl font-extrabold text-earth-forest">
                          {formatCurrency(estimate.estimatedTotal)}
                        </span>
                      </div>

                      <AddressLocationPicker
                        value={shippingAddress}
                        onChange={setShippingAddress}
                        label={t('customer.shippingAddress')}
                        required
                      />

                      <div>
                        <label className="block text-xs font-bold mb-1">{t('common.notes')}</label>
                        <input
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                          placeholder={lang === 'ta' ? 'à®†à®°à¯à®Ÿà®°à¯ à®•à¯à®±à®¿à®ªà¯à®ªà¯ (à®¤à®®à®¿à®´à®¿à®²à¯)' : 'Delivery note (English)'}
                          className="input-field"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handlePlaceOrder}
                        className="w-full min-h-[46px] rounded-xl font-bold text-white bg-gradient-to-r from-earth-forest to-emerald-700 shadow-md flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        <span>{t('customer.placeOrder')}</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500 py-4">Select product quantities to calculate estimate.</p>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2 (and visible below when browsing): ORDER TRACKING TIMELINE */}
        {(activeTab === 'orders' || activeTab === 'shop') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Truck className="w-5 h-5 text-earth-forest" />
                <span>{t('customer.myOrders')}</span>
              </h2>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { key: 'all', labelEn: 'All', labelTa: 'அனைத்தும்' },
                  { key: 'placed', labelEn: 'Pending', labelTa: 'நிலுவையில்' },
                  { key: 'accepted', labelEn: 'Accepted', labelTa: 'ஏற்கப்பட்டது' },
                  { key: 'rejected', labelEn: 'Rejected', labelTa: 'நிராகரிக்கப்பட்டது' },
                  { key: 'in_production', labelEn: 'In Production', labelTa: 'உற்பத்தியில்' },
                  { key: 'ready', labelEn: 'Ready', labelTa: 'தயார்' },
                  { key: 'out_for_delivery', labelEn: 'Shipped', labelTa: 'அனுப்பப்பட்டது' },
                  { key: 'delivered', labelEn: 'Delivered', labelTa: 'வழங்கப்பட்டது' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setOrderStatusFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${
                      orderStatusFilter === tab.key
                        ? 'bg-earth-forest text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
                    }`}
                  >
                    {lang === 'ta' ? tab.labelTa : tab.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {orders.filter((o) => orderStatusFilter === 'all' || o.status === orderStatusFilter).length === 0 ? (
              <EmptyState />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {orders.filter((o) => orderStatusFilter === 'all' || o.status === orderStatusFilter).map((ord) => {
                  const currentIdx = TIMELINE_STEPS.findIndex((s) => s.key === ord.status);
                  const clusterMeta = ord.clusterId ? getClusterMeta(ord.clusterId) : null;
                  return (
                    <div key={ord._id} className="glass-card p-5 space-y-4">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-earth-forest">{ord.orderCode}</span>
                            {clusterMeta && (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${clusterMeta.badgeClass}`}>
                                {pickLangText(clusterMeta, lang)}
                              </span>
                            )}
                          </div>
                          <h3 className="font-extrabold text-base mt-0.5">{ord.companyId?.name}</h3>
                          <p className="text-xs text-stone-500">
                            {formatCurrency(ord.finalTotal)} • Ordered: {new Date(ord.createdAt).toLocaleDateString()}
                            {ord.expectedDeliveryDate ? ` • Expected: ${new Date(ord.expectedDeliveryDate).toLocaleDateString()}` : ''}
                          </p>
                          <p className="text-xs text-stone-500 mt-0.5">
                            {t('customer.shippingAddress')}: {ord.shippingAddress}
                          </p>
                        </div>
                        <StatusBadge status={ord.status} />
                      </div>

                      <div className="space-y-1 text-xs">
                        {ord.items.map((it) => (
                          <div key={it._id} className="flex justify-between text-stone-600 dark:text-stone-300">
                            <span>{pickLangText(it, lang)} × {it.quantity}</span>
                            <span>{formatCurrency(it.lineTotal)}</span>
                          </div>
                        ))}
                      </div>

                      {ord.status === 'rejected' ? (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{lang === 'ta' ? ord.rejectionReasonTa || ord.rejectionReason : ord.rejectionReason}</span>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] font-semibold text-stone-500">
                              <span>{t('customer.orderTimeline')}</span>
                              <span>{ord.productionProgress ?? 0}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-earth-forest to-emerald-500 transition-all duration-500"
                                style={{ width: `${ord.productionProgress ?? 0}%` }}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1">
                            {TIMELINE_STEPS.map((step, idx) => {
                              const done = currentIdx >= idx;
                              const historyMatch = (ord.statusHistory || []).find((h) => h.status === step.key);
                              return (
                                <div key={step.key} className="flex flex-col items-center text-center">
                                  <div
                                    className={`w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center ${
                                      done
                                        ? 'bg-earth-forest text-white shadow-sm'
                                        : 'bg-stone-200 dark:bg-stone-800 text-stone-500'
                                    }`}
                                  >
                                    {idx + 1}
                                  </div>
                                  <span className="text-[10px] font-semibold mt-1 text-stone-700 dark:text-stone-300 leading-tight">
                                    {lang === 'ta' ? step.labelTa : step.labelEn}
                                  </span>
                                  {historyMatch && (
                                    <span className="text-[9px] text-stone-400 inline-flex items-center gap-0.5 mt-0.5">
                                      <Clock className="w-2.5 h-2.5" />
                                      {new Date(historyMatch.changedAt).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: CUSTOMER PROFILE (NO Customer ID shown anywhere) */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 glass-card p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold flex items-center gap-2">
                  <User className="w-5 h-5 text-earth-forest" />
                  <span>{t('customer.editProfile')}</span>
                </h2>
                <button
                  type="button"
                  onClick={handleCustomerLogout}
                  className="btn-secondary text-rose-600 text-xs min-h-[36px]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('common.logout')}</span>
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold mb-1">{t('auth.fullName')}</label>
                  <input
                    required
                    value={profileForm.name}
                    onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                    className="input-field"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">{t('auth.email')}</label>
                    <input
                      type="email"
                      required
                      value={profileForm.email}
                      onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{t('auth.phone')}</label>
                    <input
                      required
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                      className="input-field"
                    />
                  </div>
                </div>

                <AddressLocationPicker
                  value={profileForm.address}
                  onChange={(addr) => setProfileForm((p) => ({ ...p, address: addr }))}
                  label={t('customer.shippingAddress')}
                />

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full min-h-[44px] rounded-xl font-bold text-white bg-gradient-to-r from-earth-forest to-emerald-700 shadow-md"
                >
                  {savingProfile ? t('common.loading') : t('customer.saveProfile')}
                </button>
              </form>
            </div>

            <div className="lg:col-span-5 glass-card p-6 space-y-5 h-fit">
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-earth-forest" />
                <span>{t('customer.changePassword')}</span>
              </h2>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold mb-1">{t('customer.currentPassword')}</label>
                  <PasswordInput
                    required
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('customer.newPassword')}</label>
                  <PasswordInput
                    required
                    minLength={6}
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                  />
                </div>
                <button type="submit" disabled={savingPassword} className="btn-secondary w-full">
                  {savingPassword ? t('common.loading') : t('customer.updatePassword')}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </NavbarShell>
  );
}
