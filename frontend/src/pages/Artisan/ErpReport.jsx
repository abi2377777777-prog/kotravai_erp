import { useState, useEffect, useCallback } from 'react';
import { Download, Filter } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import DataTable from '../../components/DataTable';

export default function ErpReport() {
  const { t } = useTranslation();
  const [reportType, setReportType] = useState('stock');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(false);

  const buildQueryString = useCallback(
    (format = 'json') => {
      const params = new URLSearchParams({ format });
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (minAmount) params.set('minAmount', minAmount);
      if (maxAmount) params.set('maxAmount', maxAmount);
      return params.toString();
    },
    [startDate, endDate, minAmount, maxAmount]
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/erp/reports/${reportType}?${buildQueryString('json')}`);
      setRows(res.data.data.rows || []);
      setSummary(res.data.data.summary || {});
    } finally {
      setLoading(false);
    }
  }, [reportType, buildQueryString]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const downloadFile = async (format) => {
    const res = await api.get(`/erp/reports/${reportType}?${buildQueryString(format)}`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${reportType}-report.${format}`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const columnsByType = {
    stock: [
      { key: 'categoryKey', label: 'Category' },
      { key: 'nameEn', label: 'Item' },
      { key: 'quantity', label: 'Qty / Load' },
      { key: 'unitPrice', label: 'Unit Price' },
      { key: 'totalCost', label: 'Total Cost' },
      { key: 'date', label: 'Date' },
    ],
    production: [
      { key: 'batchCode', label: 'Batch' },
      { key: 'productNameEn', label: 'Product' },
      { key: 'quantityProduced', label: 'Produced' },
      { key: 'quantitySold', label: 'Sold' },
      { key: 'costPerUnit', label: 'Cost/Unit' },
      { key: 'totalRevenue', label: 'Revenue' },
    ],
    payment: [
      { key: 'entryKind', label: 'Type' },
      { key: 'party', label: 'Employee / Source' },
      { key: 'amount', label: 'Amount' },
      { key: 'runningTotal', label: 'Running Total' },
      { key: 'paymentMethod', label: 'Method' },
      { key: 'date', label: 'Date' },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-extrabold">{t('erp.report.title')}</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => downloadFile('csv')} className="btn-secondary text-xs">
            <Download className="w-4 h-4" />
            <span>{t('erp.report.exportCsv')}</span>
          </button>
          <button type="button" onClick={() => downloadFile('pdf')} className="btn-primary text-xs">
            <Download className="w-4 h-4" />
            <span>{t('erp.report.exportPdf')}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div>
          <label className="block text-xs font-bold mb-1">Report Type</label>
          <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="input-field">
            <option value="stock">{t('erp.report.stockReport')}</option>
            <option value="production">{t('erp.report.productionReport')}</option>
            <option value="payment">{t('erp.report.paymentReport')}</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('erp.report.startDate')}</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('erp.report.endDate')}</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('erp.report.minAmount')}</label>
          <input type="number" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">{t('erp.report.maxAmount')}</label>
          <input type="number" value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} className="input-field" />
        </div>
        <button type="button" onClick={loadReport} className="btn-primary">
          <Filter className="w-4 h-4" />
          <span>{t('common.filter')}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-3 text-xs font-bold text-stone-600 dark:text-stone-300">
        {Object.entries(summary).map(([k, v]) => (
          <span key={k} className="px-3 py-1.5 rounded-xl glass-card">
            {k}: {String(v)}
          </span>
        ))}
      </div>

      <DataTable columns={columnsByType[reportType]} rows={rows} loading={loading} searchable={false} />
    </div>
  );
}
