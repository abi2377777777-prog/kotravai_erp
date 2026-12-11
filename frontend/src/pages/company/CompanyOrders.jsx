import { useEffect, useState, useCallback } from 'react';
import { Check, Truck, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import RequestCard from '../../components/RequestCard';
import { EmptyState, SkeletonGrid } from '../../components/FeedbackStates';
import { celebrateSuccess, formatCurrency, pickLangText } from '../../utils/format';

const NEXT_STAGE = {
  accepted: 'in_production',
  in_production: 'ready',
  ready: 'out_for_delivery',
  out_for_delivery: 'delivered',
};

export default function CompanyOrders() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/company/orders?limit=50');
      setOrders(res.data.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    const onNotif = () => loadOrders();
    window.addEventListener('kottravai:notification', onNotif);
    return () => window.removeEventListener('kottravai:notification', onNotif);
  }, [loadOrders]);

  const handleRespond = async (orderId, action) => {
    const res = await api.patch(`/company/orders/${orderId}/respond`, {
      action,
      rejectionReason: action === 'reject' ? 'Unable to fulfill currently' : undefined,
    });
    if (action === 'accept') celebrateSuccess();
    toast.success(res.data.message);
    loadOrders();
  };

  const handleAdvance = async (orderId, nextStatus) => {
    const res = await api.patch(`/company/orders/${orderId}/status`, {
      status: nextStatus,
      note: `Moved to ${nextStatus}`,
    });
    toast.success(res.data.message);
    loadOrders();
  };

  if (loading) return <SkeletonGrid count={3} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t('company.customerOrders')}</h1>

      {orders.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {orders.map((order) => {
            const nextStatus = NEXT_STAGE[order.status];
            return (
              <RequestCard
                key={order._id}
                code={order.orderCode}
                title={`${order.customerId?.name || 'Customer'} (${order.customerId?.email || ''})`}
                subtitle={`${order.shippingAddress} • ${formatCurrency(order.finalTotal)}`}
                status={order.status}
                footer={
                  <div className="flex flex-wrap gap-2">
                    {order.status === 'placed' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRespond(order._id, 'reject')}
                          className="btn-secondary text-rose-600 text-xs"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>{t('company.rejectRequest')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(order._id, 'accept')}
                          className="btn-primary text-xs"
                        >
                          <Check className="w-4 h-4" />
                          <span>{t('company.acceptOrder')}</span>
                        </button>
                      </>
                    )}
                    {nextStatus && (
                      <button
                        type="button"
                        onClick={() => handleAdvance(order._id, nextStatus)}
                        className="btn-primary text-xs"
                      >
                        <Truck className="w-4 h-4" />
                        <span>
                          {t('company.advanceStatus')}: {nextStatus.replace('_', ' ')}
                        </span>
                      </button>
                    )}
                  </div>
                }
              >
                <div className="space-y-2">
                  {order.items.map((item) => (
                    <div
                      key={item._id}
                      className="flex items-center justify-between text-sm px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-900/60"
                    >
                      <span className="font-semibold">
                        {pickLangText(item, lang)} × {item.quantity} {item.unit}
                      </span>
                      <span className="font-bold">{formatCurrency(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
              </RequestCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
