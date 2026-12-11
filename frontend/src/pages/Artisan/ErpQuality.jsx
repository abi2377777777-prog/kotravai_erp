import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../services/api';
import StatCard from '../../components/StatCard';
import { StatusBadge, SkeletonGrid } from '../../components/FeedbackStates';
import { pickLangText } from '../../utils/format';

const GRADE_COLORS = ['#2E6F40', '#37498A', '#D99B16', '#C85A32'];

export default function ErpQuality() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';

  const [checks, setChecks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const { register, handleSubmit, reset } = useForm();

  const loadQuality = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        api.get('/erp/quality?limit=30'),
        api.get('/erp/quality/stats'),
      ]);
      setChecks(listRes.data.data || []);
      setStats(statsRes.data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuality();
  }, [loadQuality]);

  const onCreateCheck = async (values) => {
    const defectsList = (values.defects || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await api.post('/erp/quality', {
      batchCode: values.batchCode,
      productNameEn: lang === 'en' ? values.productName : undefined,
      productNameTa: lang === 'ta' ? values.productName : undefined,
      inspectorName: values.inspectorName,
      totalChecked: Number(values.totalChecked),
      passedCount: Number(values.passedCount),
      status: values.status,
      grade: values.grade,
      defects: defectsList,
      photo: values.photo || '',
      notes: values.notes || '',
    });
    toast.success(res.data.message);
    reset();
    loadQuality();
  };

  if (loading) return <SkeletonGrid count={3} />;

  const gradeChartData = (stats?.byGrade || []).map((g) => ({
    name: `Grade ${g._id}`,
    value: g.count,
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t('erp.quality.title')}</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Batches Checked" value={stats?.totalBatches || 0} icon={ShieldCheck} accentClass="from-earth-forest to-emerald-700" />
        <StatCard title="Batch Pass Rate" value={`${stats?.batchPassRatePercent || 0}%`} accentClass="from-earth-indigo to-blue-700" />
        <StatCard title="Overall Defect Rate" value={`${stats?.overallDefectRatePercent || 0}%`} accentClass="from-amber-600 to-rose-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card p-5 space-y-4">
          <h2 className="font-extrabold text-base">{t('erp.quality.addCheck')}</h2>
          <form onSubmit={handleSubmit(onCreateCheck)} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder={t('erp.quality.batchCode')} className="input-field" {...register('batchCode', { required: true })} />
            <input placeholder={t('erp.quality.inspector')} className="input-field" {...register('inspectorName', { required: true })} />
            <input
              placeholder={lang === 'ta' ? 'பொருள் பெயர் (தமிழில் — ஆங்கிலம் தானாக வரும்)' : 'Product Name (English — Tamil auto-generated)'}
              className="input-field sm:col-span-2"
              {...register('productName', { required: true })}
            />
            <input type="number" min="1" placeholder={t('erp.quality.totalChecked')} className="input-field" {...register('totalChecked', { required: true })} />
            <input type="number" min="0" placeholder={t('erp.quality.passedCount')} className="input-field" {...register('passedCount', { required: true })} />
            <select className="input-field" {...register('status', { required: true })}>
              <option value="pass">Pass</option>
              <option value="fail">Fail</option>
            </select>
            <select className="input-field" {...register('grade', { required: true })}>
              <option value="A">Grade A</option>
              <option value="B">Grade B</option>
              <option value="C">Grade C</option>
              <option value="reject">Reject</option>
            </select>
            <input placeholder={t('erp.quality.defects')} className="input-field sm:col-span-2" {...register('defects')} />
            <input placeholder={t('erp.quality.photoUrl')} className="input-field sm:col-span-2" {...register('photo')} />
            <button type="submit" className="btn-primary sm:col-span-2">{t('common.save')}</button>
          </form>
        </div>

        <div className="lg:col-span-5 glass-card p-5">
          <h3 className="font-bold text-sm mb-3">Grade Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={gradeChartData} dataKey="value" nameKey="name" outerRadius={85} label>
                  {gradeChartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={GRADE_COLORS[idx % GRADE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {checks.map((qc) => (
          <div key={qc._id} className="glass-card p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {qc.photo && <img src={qc.photo} alt={qc.batchCode} className="w-12 h-12 rounded-xl object-cover" />}
              <div className="text-xs space-y-0.5">
                <div className="font-mono font-bold text-earth-terracotta">{qc.batchCode} • Grade {qc.grade}</div>
                <div className="font-bold text-sm">{pickLangText(qc, lang, 'productNameEn', 'productNameTa')}</div>
                <div className="text-stone-500">
                  Checked: {qc.totalChecked} • Passed: {qc.passedCount} • Defect Rate: {qc.defectRatePercent}%
                </div>
              </div>
            </div>
            <StatusBadge status={qc.status} />
          </div>
        ))}
      </div>
    </div>
  );
}
