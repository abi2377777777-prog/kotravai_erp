import { useEffect, useState, useCallback } from 'react';
import { Plus, Send, Truck, CheckCircle2, History, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useClusterTheme } from '../../context/ClusterThemeContext';
import StatCard from '../../components/StatCard';
import { StatusBadge, SkeletonGrid } from '../../components/FeedbackStates';
import { celebrateSuccess, formatCurrency, pickLangText } from '../../utils/format';

export default function ErpStock() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const cluster = useClusterTheme();

  const [stockData, setStockData] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [companyProducts, setCompanyProducts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCat, setSelectedCat] = useState(cluster.categories[0]?.key || '');
  const [acceptedAlert, setAcceptedAlert] = useState(false);

  // Add Resource form
  const { register, handleSubmit, reset, watch } = useForm({
    defaultValues: { categoryKey: cluster.categories[0]?.key || '', loadCount: 1 },
  });
  const formCatKey = watch('categoryKey');
  const activeCatConfig = cluster.categories.find((c) => c.key === formCatKey) || cluster.categories[0];

  // Raw Material Request state (supports multiple materials per request)
  const [reqCompanyId, setReqCompanyId] = useState('');
  const [reqProductId, setReqProductId] = useState('');
  const [reqQty, setReqQty] = useState(10);
  const [reqItems, setReqItems] = useState([]);
  const [reqNotes, setReqNotes] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [stockRes, ledgerRes, compRes, reqRes] = await Promise.all([
        api.get('/erp/stock'),
        api.get('/erp/ledger?entryType=procurement&limit=20'),
        api.get('/companies?limit=50'),
        api.get('/stock-requests?limit=30'),
      ]);
      setStockData(stockRes.data.data);
      setLedger(ledgerRes.data.data || []);
      setCompanies(compRes.data.data || []);
      setRequests(reqRes.data.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const onNotif = (e) => {
      if (e.detail?.category === 'stock_request' && e.detail?.messageCode?.includes('ACCEPTED')) {
        celebrateSuccess();
        setAcceptedAlert(true);
      }
      loadAll();
    };
    window.addEventListener('kottravai:notification', onNotif);
    return () => window.removeEventListener('kottravai:notification', onNotif);
  }, [loadAll]);

  useEffect(() => {
    setReqItems([]);
    if (!reqCompanyId) {
      setCompanyProducts([]);
      return;
    }
    api.get(`/companies/${reqCompanyId}?isRawMaterial=true`).then((res) => {
      const prods = res.data.data.products || [];
      setCompanyProducts(prods);
      setReqProductId(prods[0]?._id || '');
    });
  }, [reqCompanyId]);

  const onAddResource = async (values) => {
    const cat = cluster.categories.find((c) => c.key === values.categoryKey);
    const payload = {
      categoryKey: values.categoryKey,
      nameEn: lang === 'en' ? values.name : undefined,
      nameTa: lang === 'ta' ? values.name : undefined,
      unit: values.unit || cat?.defaultUnit || 'kg',
      unitPrice: Number(values.unitPrice || 0),
      totalCost: values.totalCost ? Number(values.totalCost) : undefined,
      notes: values.notes || '',
    };

    if (cat?.isLoadResource) {
      payload.loadCount = Number(values.loadCount || 1);
    } else {
      payload.quantity = Number(values.quantity || 0);
    }

    if (cluster.supportsBatchAndExpiry && cat?.trackBatchExpiry) {
      payload.batchNumber = values.batchNumber;
      payload.manufactureDate = values.manufactureDate;
      payload.expiryDate = values.expiryDate;
    }

    const res = await api.post('/erp/stock', payload);
    toast.success(res.data.message);
    reset({ categoryKey: values.categoryKey, loadCount: 1 });
    loadAll();
  };

  const handleAddMaterialRow = () => {
    const prod = companyProducts.find((p) => p._id === reqProductId);
    if (!prod || Number(reqQty) <= 0) return;
    setReqItems((prev) => {
      const existing = prev.find((i) => i.companyProductId === prod._id);
      if (existing) {
        return prev.map((i) =>
          i.companyProductId === prod._id ? { ...i, quantity: i.quantity + Number(reqQty) } : i
        );
      }
      return [
        ...prev,
        {
          companyProductId: prod._id,
          nameEn: prod.nameEn,
          nameTa: prod.nameTa,
          targetCategoryKey: selectedCat,
          quantity: Number(reqQty),
          unit: prod.unit || 'kg',
        },
      ];
    });
  };

  const onSendMaterialRequest = async (e) => {
    e.preventDefault();
    if (!reqCompanyId) {
      toast.error('Please select a company');
      return;
    }
    let itemsToSend = reqItems;
    if (itemsToSend.length === 0) {
      const prod = companyProducts.find((p) => p._id === reqProductId);
      if (!prod) {
        toast.error('Please select a material');
        return;
      }
      itemsToSend = [
        {
          companyProductId: prod._id,
          targetCategoryKey: selectedCat,
          quantity: Number(reqQty),
          unit: prod.unit || 'kg',
        },
      ];
    }

    const res = await api.post('/stock-requests', {
      companyId: reqCompanyId,
      items: itemsToSend.map(({ companyProductId, targetCategoryKey, quantity, unit }) => ({
        companyProductId,
        targetCategoryKey,
        quantity,
        unit,
      })),
      notes: reqNotes,
    });
    toast.success(res.data.message);
    setReqItems([]);
    setReqNotes('');
    loadAll();
  };

  if (loading) return <SkeletonGrid count={4} />;

  const activeGroup =
    (stockData?.groupedByCategory || []).find((g) => g.categoryKey === selectedCat) ||
    stockData?.groupedByCategory?.[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-extrabold">{t('erp.stock.title')}</h1>
        <div className="flex gap-3">
          <StatCard
            title={t('erp.home.totalStockValue')}
            value={formatCurrency(stockData?.summary?.grandTotalCost || 0)}
            accentClass={cluster.gradientClass}
          />
          <StatCard
            title={t('erp.stock.costPerUnit')}
            value={formatCurrency(stockData?.summary?.costPerUnit || 0)}
            subtitle={`${stockData?.summary?.totalProducedUnits || 0} units`}
            accentClass="from-earth-forest to-emerald-700"
          />
        </div>
      </div>

      {acceptedAlert && (
        <div className="glass-card p-4 border-l-4 border-l-earth-forest bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-earth-forest dark:text-emerald-300">
            <CheckCircle2 className="w-5 h-5" />
            <span>{t('erp.stock.requestAcceptedBanner')}</span>
          </div>
          <button type="button" onClick={() => setAcceptedAlert(false)} className="text-xs font-bold underline">
            OK
          </button>
        </div>
      )}

      {/* Category Pills */}
      <div className="flex flex-wrap gap-2">
        {(stockData?.groupedByCategory || []).map((cat) => (
          <button
            key={cat.categoryKey}
            type="button"
            onClick={() => setSelectedCat(cat.categoryKey)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              selectedCat === cat.categoryKey
                ? `bg-gradient-to-r ${cluster.gradientClass} text-white shadow-md`
                : 'glass-card hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {pickLangText(cat, lang)} ({cat.itemsCount}) • {formatCurrency(cat.totalCost)}
          </button>
        ))}
      </div>

      {/* Category Items + Add Resource Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base">{pickLangText(activeGroup, lang)}</h2>
            {activeGroup?.isLoadResource && (
              <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
                Load-only resource
              </span>
            )}
          </div>
          {!activeGroup || activeGroup.items.length === 0 ? (
            <p className="text-sm text-stone-500 py-6">{t('common.noData')}</p>
          ) : (
            <div className="space-y-2.5">
              {activeGroup.items.map((item) => (
                <div key={item._id} className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="font-bold text-sm">{pickLangText(item, lang)}</div>
                    <div className="text-xs text-stone-500">
                      {item.isLoadResource
                        ? `${item.loadCount || 1} load(s)`
                        : `${item.quantity} ${item.unit} × ${formatCurrency(item.unitPrice)}`}
                      {item.batchNumber ? ` • Batch: ${item.batchNumber}` : ''}
                    </div>
                  </div>
                  <div className="font-extrabold text-sm text-earth-terracotta">
                    {formatCurrency(item.totalCost)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Same Form for Adding Resource */}
        <div className="lg:col-span-5 glass-card p-5 space-y-4">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>{t('erp.stock.addResource')}</span>
          </h2>
          <form onSubmit={handleSubmit(onAddResource)} className="space-y-3">
            <div>
              <label className="block text-xs font-bold mb-1">{t('company.category')}</label>
              <select className="input-field" {...register('categoryKey', { required: true })}>
                {cluster.categories.map((c) => (
                  <option key={c.key} value={c.key}>
                    {pickLangText(c, lang)} {c.isLoadResource ? '(Load)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {lang === 'ta' ? 'பொருளின் பெயர் (தமிழில் — ஆங்கிலம் தானாக சேர்க்கப்படும்)' : 'Resource Name (English — Tamil auto-generated)'}
              </label>
              <input className="input-field" {...register('name', { required: true })} />
            </div>

            {activeCatConfig?.isLoadResource ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  {t('erp.stock.loadOnlyNotice')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">Loads</label>
                    <input type="number" min="1" className="input-field" {...register('loadCount')} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Total Cost (₹)</label>
                    <input type="number" step="0.01" className="input-field" {...register('totalCost', { required: true })} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold mb-1">{t('common.quantity')}</label>
                  <input type="number" step="0.01" className="input-field" {...register('quantity', { required: true })} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('common.unit')}</label>
                  <input className="input-field" defaultValue={activeCatConfig?.defaultUnit || 'kg'} {...register('unit')} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('common.price')} (₹)</label>
                  <input type="number" step="0.01" className="input-field" {...register('unitPrice', { required: true })} />
                </div>
              </div>
            )}

            {cluster.supportsBatchAndExpiry && activeCatConfig?.trackBatchExpiry && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold mb-1">{t('erp.stock.batchNumber')}</label>
                  <input className="input-field" {...register('batchNumber', { required: true })} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('erp.stock.manufactureDate')}</label>
                  <input type="date" className="input-field" {...register('manufactureDate', { required: true })} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('erp.stock.expiryDate')}</label>
                  <input type="date" className="input-field" {...register('expiryDate', { required: true })} />
                </div>
              </div>
            )}

            <button type="submit" className={`w-full min-h-[44px] rounded-xl font-semibold text-white bg-gradient-to-r ${cluster.gradientClass} shadow-md`}>
              {t('erp.stock.addResource')}
            </button>
          </form>
        </div>
      </div>

      {/* Raw Material Request to Company + Live Status + Procurement History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5 space-y-4">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <Truck className="w-5 h-5 text-earth-terracotta" />
            <span>{t('erp.stock.requestRawMaterial')}</span>
          </h2>
          <form onSubmit={onSendMaterialRequest} className="space-y-3">
            <div>
              <label className="block text-xs font-bold mb-1">{t('erp.stock.chooseCompany')}</label>
              <select
                value={reqCompanyId}
                onChange={(e) => setReqCompanyId(e.target.value)}
                className="input-field"
              >
                <option value="">-- Select Company --</option>
                {companies.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.companyCode} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Material</label>
                <select
                  value={reqProductId}
                  onChange={(e) => setReqProductId(e.target.value)}
                  className="input-field"
                >
                  {companyProducts.map((p) => (
                    <option key={p._id} value={p._id}>
                      {pickLangText(p, lang)} ({formatCurrency(p.price)}/{p.unit}, Stock: {p.stockQuantity})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t('common.quantity')}</label>
                <input
                  type="number"
                  min="1"
                  value={reqQty}
                  onChange={(e) => setReqQty(e.target.value)}
                  className="input-field"
                />
              </div>
              <button
                type="button"
                onClick={handleAddMaterialRow}
                disabled={!reqProductId}
                className="btn-secondary text-xs"
              >
                <Plus className="w-4 h-4" />
                <span>{t('erp.stock.addMaterialRow')}</span>
              </button>
            </div>

            {reqItems.length > 0 && (
              <div className="space-y-1.5 p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800">
                {reqItems.map((it) => (
                  <div key={it.companyProductId} className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      {pickLangText(it, lang)} — {it.quantity} {it.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReqItems((p) => p.filter((x) => x.companyProductId !== it.companyProductId))}
                      className="text-rose-500 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold mb-1">{t('common.notes')}</label>
              <input value={reqNotes} onChange={(e) => setReqNotes(e.target.value)} className="input-field" />
            </div>
            <button type="submit" className="btn-primary w-full">
              <Send className="w-4 h-4" />
              <span>{t('erp.stock.sendRequest')}</span>
            </button>
          </form>
        </div>

        {/* Live Request Tracking & Purchase History */}
        <div className="space-y-5">
          <div className="glass-card p-5 space-y-3">
            <h3 className="font-extrabold text-sm">{t('erp.stock.liveRequests')}</h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {requests.map((r) => (
                <div key={r._id} className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-mono font-bold text-earth-terracotta">{r.requestCode}</div>
                    <div className="text-stone-500">
                      {r.companyId?.name} • {r.items.map((i) => `${pickLangText(i, lang, 'materialNameEn', 'materialNameTa')} (${i.allowedQuantity || i.requestedQuantity} ${i.unit})`).join(', ')}
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card p-5 space-y-3">
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <History className="w-4 h-4" />
              <span>{t('erp.stock.procurementHistory')}</span>
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {ledger.map((l) => (
                <div key={l._id} className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold">{pickLangText(l, lang, 'descriptionEn', 'descriptionTa')}</div>
                    <div className="text-stone-400">{new Date(l.entryDate).toLocaleDateString()}</div>
                  </div>
                  <div className="font-extrabold text-earth-forest">{formatCurrency(l.amount)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
