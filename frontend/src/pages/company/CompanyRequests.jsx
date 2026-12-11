import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import RequestCard from '../../components/RequestCard';
import { EmptyState, SkeletonGrid } from '../../components/FeedbackStates';
import { celebrateSuccess, formatCurrency, pickLangText } from '../../utils/format';

export default function CompanyRequests() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [allowedEdits, setAllowedEdits] = useState({});
  const [rejectReasons, setRejectReasons] = useState({});

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/stock-requests?limit=50');
      const list = res.data.data || [];
      setRequests(list);
      const initialEdits = {};
      list.forEach((req) => {
        req.items.forEach((item) => {
          initialEdits[item._id] = item.requestedQuantity;
        });
      });
      setAllowedEdits(initialEdits);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
    const onNotif = () => loadRequests();
    window.addEventListener('kottravai:notification', onNotif);
    return () => window.removeEventListener('kottravai:notification', onNotif);
  }, [loadRequests]);

  const handleAccept = async (reqDoc) => {
    const items = reqDoc.items.map((item) => ({
      itemId: item._id,
      allowedQuantity: Number(allowedEdits[item._id] ?? item.requestedQuantity),
    }));
    const res = await api.patch(`/stock-requests/${reqDoc._id}/respond`, {
      action: 'accept',
      items,
    });
    celebrateSuccess();
    toast.success(res.data.message || t('company.stockTransferred'));
    loadRequests();
  };

  const handleReject = async (reqDoc) => {
    const reason = rejectReasons[reqDoc._id] || 'Out of stock';
    const res = await api.patch(`/stock-requests/${reqDoc._id}/respond`, {
      action: 'reject',
      rejectionReason: reason,
    });
    toast.success(res.data.message);
    loadRequests();
  };

  if (loading) return <SkeletonGrid count={3} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t('company.incomingRequests')}</h1>

      {requests.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {requests.map((reqDoc) => (
            <RequestCard
              key={reqDoc._id}
              code={reqDoc.requestCode}
              title={`${reqDoc.clusterId.toUpperCase()} — ${reqDoc.userId?.unitName || ''}`}
              subtitle={reqDoc.notes || new Date(reqDoc.createdAt).toLocaleString()}
              status={reqDoc.status}
              footer={
                reqDoc.status === 'pending' && (
                  <div className="w-full space-y-3">
                    <input
                      type="text"
                      placeholder={t('company.rejectReason')}
                      value={rejectReasons[reqDoc._id] || ''}
                      onChange={(e) => setRejectReasons((p) => ({ ...p, [reqDoc._id]: e.target.value }))}
                      className="input-field min-h-[38px] text-xs"
                    />
                    <div className="flex flex-wrap gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => handleReject(reqDoc)}
                        className="btn-secondary text-rose-600 text-xs"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>{t('company.rejectRequest')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAccept(reqDoc)}
                        className="btn-primary text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t('company.acceptTransfer')}</span>
                      </button>
                    </div>
                  </div>
                )
              }
            >
              <div className="space-y-2.5">
                {reqDoc.items.map((item) => (
                  <div
                    key={item._id}
                    className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 flex items-center justify-between gap-3 flex-wrap"
                  >
                    <div>
                      <div className="font-bold text-sm">
                        {pickLangText(item, lang, 'materialNameEn', 'materialNameTa')}
                      </div>
                      <div className="text-xs text-stone-500">
                        {t('company.requestedQty')}: {item.requestedQuantity} {item.unit} • {formatCurrency(item.unitPrice)}/{item.unit}
                      </div>
                    </div>

                    {reqDoc.status === 'pending' ? (
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-semibold text-stone-500">{t('company.allowedQty')}:</label>
                        <input
                          type="number"
                          min="0"
                          max={item.requestedQuantity}
                          value={allowedEdits[item._id] ?? item.requestedQuantity}
                          onChange={(e) =>
                            setAllowedEdits((prev) => ({ ...prev, [item._id]: e.target.value }))
                          }
                          className="input-field w-24 min-h-[36px] py-1 text-sm font-bold text-center"
                        />
                      </div>
                    ) : (
                      <div className="text-xs font-bold text-earth-forest">
                        {t('company.allowedQty')}: {item.allowedQuantity} {item.unit} ({formatCurrency(item.lineTotal)})
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </RequestCard>
          ))}
        </div>
      )}
    </div>
  );
}
