import { useEffect, useState, useCallback } from 'react';
import { ArrowRight, Plus, CheckCircle2, XCircle, Truck, PackageCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useClusterTheme } from '../../context/ClusterThemeContext';
import RequestCard from '../../components/RequestCard';
import { StatusBadge, SkeletonGrid, EmptyState } from '../../components/FeedbackStates';
import { celebrateSuccess, formatCurrency, pickLangText } from '../../utils/format';

const ORDER_NEXT_STAGE = {
  accepted: 'in_production',
  in_production: 'ready',
  ready: 'out_for_delivery',
  out_for_delivery: 'delivered',
};

export default function ErpWorkflowOrders() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const cluster = useClusterTheme();

  const [incomingOrders, setIncomingOrders] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [rejectReasons, setRejectReasons] = useState({});
  const [loading, setLoading] = useState(true);
  const { register, handleSubmit, reset } = useForm();

  const loadWorkflow = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, wfRes, empRes] = await Promise.all([
        api.get('/erp/orders?limit=50'),
        api.get('/erp/workflow?limit=50'),
        api.get('/erp/employees?limit=100'),
      ]);
      setIncomingOrders(ordRes.data.data || []);
      setAssignments(wfRes.data.data || []);
      setEmployees(empRes.data.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkflow();
    const onNotif = () => loadWorkflow();
    window.addEventListener('kottravai:notification', onNotif);
    return () => window.removeEventListener('kottravai:notification', onNotif);
  }, [loadWorkflow]);

  const handleOrderRespond = async (orderId, action) => {
    const res = await api.patch(`/erp/orders/${orderId}/respond`, {
      action,
      rejectionReason: action === 'reject' ? rejectReasons[orderId] || 'Cluster capacity full' : undefined,
    });
    if (action === 'accept') celebrateSuccess();
    toast.success(res.data.message);
    loadWorkflow();
  };

  const handleOrderAdvance = async (orderId, nextStatus) => {
    const res = await api.patch(`/erp/orders/${orderId}/status`, { status: nextStatus });
    if (nextStatus === 'delivered') celebrateSuccess();
    toast.success(res.data.message);
    loadWorkflow();
  };

  const onCreateWorkOrder = async (values) => {
    const res = await api.post('/erp/workflow', {
      titleEn: lang === 'en' ? values.title : undefined,
      titleTa: lang === 'ta' ? values.title : undefined,
      targetQuantity: Number(values.targetQuantity),
      assignedArtisans: values.artisanId ? [values.artisanId] : [],
      notes: values.notes || '',
    });
    toast.success(res.data.message);
    reset();
    loadWorkflow();
  };

  const advanceWorkflowStage = async (wf) => {
    const stages = cluster.workflowStages || [];
    const idx = stages.findIndex((s) => s.key === wf.currentStageKey);
    const nextStage = stages[idx + 1];
    if (!nextStage) return;

    const isLast = idx + 1 === stages.length - 1;
    const res = await api.patch(`/erp/workflow/${wf._id}/stage`, {
      stageKey: nextStage.key,
      status: isLast ? 'completed' : 'in_progress',
    });
    toast.success(res.data.message);
    loadWorkflow();
  };

  if (loading) return <SkeletonGrid count={3} />;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-extrabold">{t('erp.orders.title')}</h1>

      {/* Section 1: Incoming Customer Orders Routed to This Cluster */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-5 h-5 text-earth-terracotta" />
          <h2 className="text-lg font-extrabold">
            {t('erp.orders.incomingOrders')} ({incomingOrders.length})
          </h2>
        </div>

        {incomingOrders.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {incomingOrders.map((ord) => {
              const nextStatus = ORDER_NEXT_STAGE[ord.status];
              return (
                <RequestCard
                  key={ord._id}
                  code={ord.orderCode}
                  title={`${ord.customerId?.name || 'Customer'} (${ord.customerId?.email || ''})`}
                  subtitle={`${ord.shippingAddress} • ${formatCurrency(ord.finalTotal)} • ${t('erp.orders.expectedDelivery')}: ${
                    ord.expectedDeliveryDate ? new Date(ord.expectedDeliveryDate).toLocaleDateString() : 'TBD'
                  }`}
                  status={ord.status}
                  footer={
                    <div className="w-full space-y-2.5">
                      {ord.status === 'placed' && (
                        <>
                          <input
                            type="text"
                            placeholder={t('company.rejectReason')}
                            value={rejectReasons[ord._id] || ''}
                            onChange={(e) => setRejectReasons((p) => ({ ...p, [ord._id]: e.target.value }))}
                            className="input-field min-h-[36px] text-xs"
                          />
                          <div className="flex flex-wrap gap-2 justify-end">
                            <button
                              type="button"
                              onClick={() => handleOrderRespond(ord._id, 'reject')}
                              className="btn-secondary text-rose-600 text-xs"
                            >
                              <XCircle className="w-4 h-4" />
                              <span>{t('erp.orders.rejectOrder')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOrderRespond(ord._id, 'accept')}
                              className="btn-primary text-xs"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>{t('erp.orders.acceptOrder')}</span>
                            </button>
                          </div>
                        </>
                      )}
                      {nextStatus && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleOrderAdvance(ord._id, nextStatus)}
                            className={`min-h-[40px] px-4 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 bg-gradient-to-r ${cluster.gradientClass} shadow-sm`}
                          >
                            <Truck className="w-4 h-4" />
                            <span>
                              {t('erp.orders.advanceOrderStatus')}: {nextStatus.replace(/_/g, ' ').toUpperCase()}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  }
                >
                  <div className="space-y-2">
                    {ord.items.map((item) => (
                      <div key={item._id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900/60">
                        <span className="font-bold">
                          {pickLangText(item, lang)} × {item.quantity} {item.unit}
                        </span>
                        <span className="font-bold">{formatCurrency(item.lineTotal)}</span>
                      </div>
                    ))}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-semibold text-stone-500">
                        <span>Production Progress</span>
                        <span>{ord.productionProgress ?? 0}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
                        <div
                          className={`h-full bg-gradient-to-r ${cluster.gradientClass} transition-all duration-300`}
                          style={{ width: `${ord.productionProgress ?? 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </RequestCard>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Internal Artisan Production Planning & Workflow */}
      <section className="space-y-4">
        <div className="glass-card p-5 space-y-4">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>{t('erp.orders.createWorkOrder')}</span>
          </h2>
          <form onSubmit={handleSubmit(onCreateWorkOrder)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              placeholder={t('erp.orders.workTitleSingle')}
              className="input-field sm:col-span-2"
              {...register('title', { required: true })}
            />
            <input
              type="number"
              min="1"
              placeholder={t('erp.orders.targetQty')}
              className="input-field"
              {...register('targetQuantity', { required: true })}
            />
            <select className="input-field" {...register('artisanId')}>
              <option value="">-- {t('erp.orders.assignArtisans')} --</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>{e.name}</option>
              ))}
            </select>
            <button
              type="submit"
              className={`min-h-[44px] sm:col-span-2 lg:col-span-4 rounded-xl font-bold text-white bg-gradient-to-r ${cluster.gradientClass}`}
            >
              {t('common.save')}
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {assignments.map((wf) => {
            const stages = cluster.workflowStages || [];
            const currentIdx = stages.findIndex((s) => s.key === wf.currentStageKey);
            const hasNext = currentIdx >= 0 && currentIdx < stages.length - 1;

            return (
              <div key={wf._id} className={`glass-card p-5 border-l-4 ${cluster.borderAccent} space-y-3`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold text-earth-terracotta">{wf.workOrderCode}</div>
                    <h3 className="font-extrabold text-base">{pickLangText(wf, lang, 'titleEn', 'titleTa')}</h3>
                    <div className="text-xs text-stone-500">
                      Target: {wf.targetQuantity} • Artisans: {(wf.assignedArtisans || []).map((a) => a.name).join(', ') || 'Unassigned'}
                    </div>
                  </div>
                  <StatusBadge status={wf.status} />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {stages.map((st, idx) => (
                    <span
                      key={st.key}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        idx <= currentIdx
                          ? `bg-gradient-to-r ${cluster.gradientClass} text-white`
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-500'
                      }`}
                    >
                      {pickLangText(st, lang)}
                    </span>
                  ))}
                </div>

                {hasNext && (
                  <div className="flex justify-end">
                    <button type="button" onClick={() => advanceWorkflowStage(wf)} className="btn-secondary text-xs">
                      <span>{t('erp.orders.moveStage')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
