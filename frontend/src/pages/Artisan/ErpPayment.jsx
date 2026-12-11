import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Brain, IndianRupee, TrendingUp, Plus, FileSpreadsheet, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useClusterTheme } from '../../context/ClusterThemeContext';
import StatCard from '../../components/StatCard';
import { SkeletonGrid } from '../../components/FeedbackStates';
import { formatCurrency, pickLangText } from '../../utils/format';

export default function ErpPayment() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const cluster = useClusterTheme();

  const [production, setProduction] = useState([]);
  const [wages, setWages] = useState([]);
  const [wageHistory, setWageHistory] = useState([]);
  const [incomeData, setIncomeData] = useState({ entries: [], runningTotal: 0 });
  const [pnl, setPnl] = useState(null);
  const [loading, setLoading] = useState(true);

  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [plannedQty, setPlannedQty] = useState(100);

  const prodForm = useForm();
  const incForm = useForm();

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, wageRes, histRes, incRes, pnlRes] = await Promise.all([
        api.get('/erp/production?limit=20'),
        api.get('/erp/wages/calculate'),
        api.get('/erp/wages/history?limit=20'),
        api.get('/erp/income?limit=20'),
        api.get('/erp/finance/pnl'),
      ]);
      setProduction(prodRes.data.data || []);
      setWages(wageRes.data.data || []);
      setWageHistory(histRes.data.data || []);
      setIncomeData(incRes.data.data || { entries: [], runningTotal: 0 });
      setPnl(pnlRes.data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const onRecordProduction = async (values) => {
    const res = await api.post('/erp/production', {
      productNameEn: lang === 'en' ? values.productName : undefined,
      productNameTa: lang === 'ta' ? values.productName : undefined,
      unit: cluster.outputUnitEn,
      quantityProduced: Number(values.quantityProduced),
      quantitySold: Number(values.quantitySold || 0),
      unitSellingPrice: Number(values.unitSellingPrice || 0),
      materialCostUsed: Number(values.materialCostUsed || 0),
      loadCostUsed: Number(values.loadCostUsed || 0),
      laborCostAllocated: Number(values.laborCostAllocated || 0),
    });
    toast.success(res.data.message);
    prodForm.reset();
    loadFinance();
  };

  const onPayWage = async (empRow) => {
    const amountToPay = empRow.pendingBalance > 0 ? empRow.pendingBalance : empRow.dailyWage;
    if (!amountToPay || amountToPay <= 0) {
      toast.error('No payable wage amount');
      return;
    }
    const res = await api.post('/erp/wages/pay', {
      employeeId: empRow.employeeId,
      amount: amountToPay,
      daysWorked: empRow.daysWorked,
      workUnits: empRow.workUnits,
    });
    toast.success(res.data.message);
    loadFinance();
  };

  const onAddIncome = async (values) => {
    const res = await api.post('/erp/income', {
      sourceEn: lang === 'en' ? values.source : undefined,
      sourceTa: lang === 'ta' ? values.source : undefined,
      amount: Number(values.amount),
      paymentMethod: values.paymentMethod || 'upi',
    });
    toast.success(res.data.message);
    incForm.reset();
    loadFinance();
  };

  const runAi = async (mode) => {
    setAiLoading(true);
    try {
      let res;
      if (mode === 'pnl') {
        res = await api.post('/erp/ai/profit-loss-analysis', {});
      } else if (mode === 'cpu') {
        res = await api.post('/erp/ai/cost-per-unit-prediction', {
          plannedQuantity: Number(plannedQty || 100),
        });
      } else {
        res = await api.post('/erp/ai/production-suggestions', {});
      }
      setAiResult({ mode, payload: res.data.data });
      toast.success(res.data.message);
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) return <SkeletonGrid count={4} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-extrabold">{t('erp.payment.title')}</h1>
        <Link to="/erp/report" className="btn-secondary">
          <FileSpreadsheet className="w-4 h-4" />
          <span>{t('erp.report.title')}</span>
        </Link>
      </div>

      {/* P&L Overview Cards */}
      {pnl && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Revenue" value={formatCurrency(pnl.totalRevenue)} icon={IndianRupee} accentClass="from-earth-forest to-emerald-700" />
          <StatCard title="Total Expenses" value={formatCurrency(pnl.expenses?.totalExpenses)} subtitle={`Wages: ${formatCurrency(pnl.expenses?.wageCost)}`} accentClass="from-amber-600 to-orange-700" />
          <StatCard
            title={t('erp.payment.profitDisplay')}
            value={formatCurrency(pnl.netProfitLoss)}
            subtitle={`${pnl.profitMarginPercent}% (${pnl.status})`}
            icon={TrendingUp}
            accentClass={pnl.netProfitLoss >= 0 ? 'from-earth-forest to-emerald-700' : 'from-rose-600 to-red-700'}
          />
          <StatCard title={t('erp.payment.runningTotal')} value={formatCurrency(incomeData.runningTotal)} subtitle="Cumulative income" accentClass={cluster.gradientClass} />
        </div>
      )}

      {/* AI Decision Making Card */}
      <div className="glass-card p-6 border-l-4 border-l-earth-indigo space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-earth-indigo to-purple-700 text-white flex items-center justify-center">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base">{t('erp.payment.aiDecisionTitle')}</h2>
              <p className="text-xs text-stone-500">FastAPI AI Microservice • Bilingual Tamil + English</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min="1"
              value={plannedQty}
              onChange={(e) => setPlannedQty(e.target.value)}
              className="input-field w-24 min-h-[38px] text-xs"
              title={t('erp.payment.plannedQty')}
            />
            <button type="button" disabled={aiLoading} onClick={() => runAi('pnl')} className="btn-primary text-xs min-h-[38px]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('erp.payment.runPnlAi')}</span>
            </button>
            <button type="button" disabled={aiLoading} onClick={() => runAi('cpu')} className="btn-secondary text-xs min-h-[38px]">
              {t('erp.payment.runCpuAi')}
            </button>
            <button type="button" disabled={aiLoading} onClick={() => runAi('prod')} className="btn-secondary text-xs min-h-[38px]">
              {t('erp.payment.runProdAi')}
            </button>
          </div>
        </div>

        {aiResult && (
          <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-3">
            {aiResult.mode === 'pnl' && (
              <>
                <p className="font-bold text-sm">{aiResult.payload.summary?.[lang] || aiResult.payload.summary?.en}</p>
                <ul className="space-y-1.5 text-xs">
                  {(aiResult.payload.recommendations || []).map((rec, i) => (
                    <li key={i} className="p-2 rounded-lg bg-white/80 dark:bg-stone-900/70">
                      • {rec[lang] || rec.en}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {aiResult.mode === 'cpu' && (
              <div className="space-y-2 text-sm">
                <p className="font-bold">{aiResult.payload.analysis?.[lang] || aiResult.payload.analysis?.en}</p>
                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  <span>Predicted Cost/Unit: {formatCurrency(aiResult.payload.predictedCostPerUnit)}</span>
                  <span>Defect-Adjusted: {formatCurrency(aiResult.payload.defectAdjustedCostPerUnit)}</span>
                  <span className="text-earth-forest">Recommended Selling Price: {formatCurrency(aiResult.payload.recommendedSellingPrice)}</span>
                </div>
              </div>
            )}
            {aiResult.mode === 'prod' && (
              <div className="space-y-2">
                <p className="font-bold text-sm">{aiResult.payload.headline?.[lang] || aiResult.payload.headline?.en}</p>
                <ul className="space-y-1.5 text-xs">
                  {(aiResult.payload.suggestions || []).map((s, i) => (
                    <li key={i} className="p-2 rounded-lg bg-white/80 dark:bg-stone-900/70">
                      • {s[lang] || s.en}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Record Production + Add Income */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5 space-y-4">
          <h2 className="font-extrabold text-base">{t('erp.payment.recordProduction')}</h2>
          <form onSubmit={prodForm.handleSubmit(onRecordProduction)} className="grid grid-cols-2 gap-3">
            <input
              placeholder={lang === 'ta' ? 'பொருளின் பெயர் (தமிழில்)' : 'Product Name (English)'}
              className="input-field col-span-2"
              {...prodForm.register('productName', { required: true })}
            />
            <input type="number" placeholder={t('erp.payment.produced')} className="input-field" {...prodForm.register('quantityProduced', { required: true })} />
            <input type="number" placeholder={t('erp.payment.sold')} className="input-field" {...prodForm.register('quantitySold')} />
            <input type="number" placeholder={t('erp.payment.sellingPrice')} className="input-field" {...prodForm.register('unitSellingPrice')} />
            <input type="number" placeholder={t('erp.payment.materialCost')} className="input-field" {...prodForm.register('materialCostUsed')} />
            <input type="number" placeholder={t('erp.payment.loadCost')} className="input-field" {...prodForm.register('loadCostUsed')} />
            <input type="number" placeholder={t('erp.payment.laborCost')} className="input-field" {...prodForm.register('laborCostAllocated')} />
            <button type="submit" className="btn-primary col-span-2">{t('common.save')}</button>
          </form>

          <div className="space-y-2 max-h-48 overflow-y-auto pt-2">
            {production.map((p) => (
              <div key={p._id} className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 flex justify-between text-xs">
                <div>
                  <span className="font-bold">{pickLangText(p, lang, 'productNameEn', 'productNameTa')}</span>
                  <div className="text-stone-400">Produced: {p.quantityProduced} • Sold: {p.quantitySold} • Cost/Unit: {formatCurrency(p.costPerUnit)}</div>
                </div>
                <div className="font-bold text-earth-forest">{formatCurrency(p.totalRevenue)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Income Entries + Running Total */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base">{t('erp.payment.incomeEntries')}</h2>
            <span className="text-xs font-extrabold text-earth-forest">
              {t('erp.payment.runningTotal')}: {formatCurrency(incomeData.runningTotal)}
            </span>
          </div>
          <form onSubmit={incForm.handleSubmit(onAddIncome)} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              placeholder={lang === 'ta' ? 'வருமான மூலம் (தமிழில்)' : 'Income Source (English)'}
              className="input-field"
              {...incForm.register('source', { required: true })}
            />
            <input type="number" placeholder={t('common.amount')} className="input-field" {...incForm.register('amount', { required: true })} />
            <button type="submit" className="btn-primary">
              <Plus className="w-4 h-4" />
              <span>{t('erp.payment.addIncome')}</span>
            </button>
          </form>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {(incomeData.entries || []).map((inc) => (
              <div key={inc._id} className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 flex justify-between text-xs">
                <div>
                  <div className="font-bold">{pickLangText(inc, lang, 'sourceEn', 'sourceTa')}</div>
                  <div className="text-stone-400">{new Date(inc.entryDate).toLocaleDateString()}</div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-earth-forest">+{formatCurrency(inc.amount)}</div>
                  <div className="text-[11px] text-stone-400">Total: {formatCurrency(inc.runningTotal)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Artisan Wage Calculation & Pay */}
      <div className="glass-card p-5 space-y-4">
        <h2 className="font-extrabold text-base">{t('erp.payment.artisanWages')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {wages.map((w) => (
            <div key={w.employeeId} className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 flex items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <div className="font-bold text-sm">{w.name}</div>
                <div className="text-stone-500">Days: {w.daysWorked} • Units: {w.workUnits}</div>
                <div>Earned: {formatCurrency(w.earnedWage)} • Paid: {formatCurrency(w.totalPaid)}</div>
                <div className="font-bold text-earth-terracotta">Pending: {formatCurrency(w.pendingBalance)}</div>
              </div>
              <button type="button" onClick={() => onPayWage(w)} className="btn-primary text-xs min-h-[38px] px-3">
                {t('erp.payment.payWage')}
              </button>
            </div>
          ))}
        </div>

        {wageHistory.length > 0 && (
          <div className="pt-4 border-t border-stone-200/70 dark:border-stone-800 space-y-2">
            <h3 className="text-sm font-bold text-stone-600 dark:text-stone-300">Wage Payout History</h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {wageHistory.map((h) => (
                <div key={h._id} className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900/50 flex justify-between text-xs">
                  <div>
                    <span className="font-bold">{h.employeeId?.name || 'Artisan'}</span> ({h.employeeId?.employeeCode || ''}) • {new Date(h.entryDate).toLocaleDateString()}
                  </div>
                  <span className="font-extrabold text-earth-terracotta">{formatCurrency(h.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
