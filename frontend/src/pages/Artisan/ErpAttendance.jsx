import { useEffect, useState, useCallback } from 'react';
import { Lock, UserPlus, Calendar, Phone, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useClusterTheme } from '../../context/ClusterThemeContext';
import DataTable from '../../components/DataTable';
import { SkeletonGrid } from '../../components/FeedbackStates';
import { formatCurrency, pickLangText } from '../../utils/format';

export default function ErpAttendance() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const cluster = useClusterTheme();

  const [employees, setEmployees] = useState([]);
  const [activeDate, setActiveDate] = useState('');
  const [lastLockedDate, setLastLockedDate] = useState(null);
  const [monthlySummary, setMonthlySummary] = useState([]);
  const [summaryMonth, setSummaryMonth] = useState('');
  const [sheet, setSheet] = useState({});
  const [loading, setLoading] = useState(true);
  const [showEmpForm, setShowEmpForm] = useState(false);

  const { register, handleSubmit, reset } = useForm();

  const loadAttendanceData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, dayRes, monthRes] = await Promise.all([
        api.get('/erp/employees?limit=100'),
        api.get('/erp/attendance/current-day'),
        api.get('/erp/attendance/monthly'),
      ]);
      const empList = empRes.data.data || [];
      setEmployees(empList);
      setActiveDate(dayRes.data.data.activeDate);
      setLastLockedDate(dayRes.data.data.lastLockedDate);
      setSummaryMonth(monthRes.data.data.month);
      setMonthlySummary(monthRes.data.data.employees || []);

      const initSheet = {};
      empList.forEach((emp) => {
        initSheet[emp._id] = { fnPresent: true, anPresent: true, workDone: '', workUnits: 0 };
      });
      setSheet(initSheet);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAttendanceData();
  }, [loadAttendanceData]);

  const onCreateEmployee = async (values) => {
    const res = await api.post('/erp/employees', {
      name: values.name,
      age: Number(values.age),
      dob: values.dob,
      gender: values.gender,
      phone: values.phone,
      address: values.address,
      designation: lang === 'en' ? values.designation : undefined,
      designationTa: lang === 'ta' ? values.designation : undefined,
      joiningDate: values.joiningDate || undefined,
      dailyWage: Number(values.dailyWage || 450),
      pieceRateBonus: Number(values.pieceRateBonus || 10),
      photo: values.photo || '',
    });
    toast.success(res.data.message);
    reset();
    setShowEmpForm(false);
    loadAttendanceData();
  };

  const handleSaveAndLockDay = async () => {
    if (employees.length === 0) return;
    const entries = employees.map((emp) => ({
      employeeId: emp._id,
      fnPresent: Boolean(sheet[emp._id]?.fnPresent),
      anPresent: Boolean(sheet[emp._id]?.anPresent),
      workDone: sheet[emp._id]?.workDone || '',
      workUnits: Number(sheet[emp._id]?.workUnits || 0),
    }));

    const res = await api.post('/erp/attendance/day', { date: activeDate, entries });
    toast.success(`${res.data.message} → ${res.data.data.nextDate}`);
    loadAttendanceData();
  };

  if (loading) return <SkeletonGrid count={4} />;

  const monthlyColumns = [
    { key: 'employeeCode', label: 'ID' },
    {
      key: 'name',
      label: t('erp.attendance.employeeName'),
      render: (r) => (
        <div className="flex items-center gap-2.5">
          {r.photo && <img src={r.photo} alt={r.name} className="w-8 h-8 rounded-lg object-cover" />}
          <div>
            <div className="font-bold">{r.name}</div>
            <div className="text-[11px] text-stone-400">
              {lang === 'ta' ? r.designationTa || r.designation : r.designation}
            </div>
          </div>
        </div>
      ),
    },
    { key: 'totalWorkingDays', label: 'Working Days' },
    { key: 'presentDays', label: 'Present' },
    { key: 'halfDays', label: 'Half-Day' },
    { key: 'absentDays', label: 'Absent' },
    {
      key: 'monthlyAttendancePercent',
      label: 'Attendance %',
      render: (r) => (
        <span className="font-bold text-earth-forest">{r.monthlyAttendancePercent ?? 0}%</span>
      ),
    },
    { key: 'totalWorkUnits', label: t('erp.attendance.workUnits') },
    { key: 'totalWageEarned', label: 'Wage Earned', render: (r) => formatCurrency(r.totalWageEarned) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold">{t('erp.attendance.title')}</h1>
          <div className="flex items-center gap-3 mt-1 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1 font-bold text-earth-terracotta">
              <Calendar className="w-3.5 h-3.5" />
              {t('erp.attendance.activeDay')}: {activeDate}
            </span>
            {lastLockedDate && <span>Last Locked: {lastLockedDate}</span>}
          </div>
        </div>
        <button type="button" onClick={() => setShowEmpForm((s) => !s)} className="btn-secondary">
          <UserPlus className="w-4 h-4" />
          <span>{t('erp.attendance.addEmployee')}</span>
        </button>
      </div>

      {/* Add Employee Form (Single-Language Designation) */}
      {showEmpForm && (
        <div className="glass-card p-5 space-y-4">
          <h2 className="font-extrabold text-base">{t('erp.attendance.addEmployee')}</h2>
          <form onSubmit={handleSubmit(onCreateEmployee)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">{t('erp.attendance.employeeName')}</label>
              <input className="input-field" {...register('name', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {lang === 'ta' ? 'பதவி (தமிழில்)' : 'Designation (English)'}
              </label>
              <input className="input-field" placeholder={lang === 'ta' ? 'தலைமை குயவர்' : 'Master Potter'} {...register('designation', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('erp.attendance.age')}</label>
              <input type="number" className="input-field" {...register('age', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('erp.attendance.dob')}</label>
              <input type="date" className="input-field" {...register('dob', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('erp.attendance.gender')}</label>
              <select className="input-field" {...register('gender', { required: true })}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('auth.phone')}</label>
              <input className="input-field" {...register('phone', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('auth.address')}</label>
              <input className="input-field" {...register('address', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Joining Date</label>
              <input type="date" className="input-field" {...register('joiningDate')} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('erp.attendance.dailyWage')}</label>
              <input type="number" defaultValue={450} className="input-field" {...register('dailyWage')} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('erp.attendance.pieceBonus')}</label>
              <input type="number" defaultValue={10} className="input-field" {...register('pieceRateBonus')} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('erp.attendance.photoUrl')}</label>
              <input className="input-field" placeholder="/images/employees/emp-01.svg" {...register('photo')} />
            </div>
            <div className="flex items-end">
              <button type="submit" className="btn-primary w-full">{t('common.save')}</button>
            </div>
          </form>
        </div>
      )}

      {/* Artisan Worker Profile Cards (10+ per cluster) */}
      <div className="space-y-3">
        <h2 className="font-extrabold text-lg">
          {pickLangText(cluster, lang)} — Artisans ({employees.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {employees.map((emp) => (
            <div key={emp._id} className="glass-card p-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <img
                  src={emp.photo || '/images/employees/emp-01.svg'}
                  alt={emp.name}
                  className="w-12 h-12 rounded-2xl object-cover border border-stone-200 dark:border-stone-700 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-mono font-bold text-earth-terracotta">{emp.employeeCode}</div>
                  <div className="font-extrabold text-sm truncate">{emp.name}</div>
                  <div className="text-[11px] text-stone-500 truncate">
                    {lang === 'ta' ? emp.designationTa || emp.designation : emp.designation || emp.skillRole}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-stone-500 space-y-1 pt-2 border-t border-stone-200/60 dark:border-stone-800">
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3 h-3 shrink-0" />
                  <span className="truncate">{emp.phone}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{emp.age} yrs • {emp.gender}</span>
                </div>
                <div className="font-bold text-earth-forest">
                  {formatCurrency(emp.dailyWage)}/day • Joined {new Date(emp.joiningDate || emp.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Daily FN / AN Attendance Sheet */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="font-extrabold text-base">
            {t('erp.attendance.activeDay')}: <span className="font-mono">{activeDate}</span>
          </h2>
          <button
            type="button"
            onClick={handleSaveAndLockDay}
            disabled={employees.length === 0}
            className={`min-h-[44px] px-5 rounded-xl font-bold text-white inline-flex items-center gap-2 bg-gradient-to-r ${cluster.gradientClass} shadow-md disabled:opacity-50`}
          >
            <Lock className="w-4 h-4" />
            <span>{t('erp.attendance.lockAndSave')}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-800 text-xs uppercase text-stone-500">
                <th className="py-2.5 pr-4">{t('erp.attendance.employeeName')}</th>
                <th className="py-2.5 px-3 text-center">{t('erp.attendance.fnSession')}</th>
                <th className="py-2.5 px-3 text-center">{t('erp.attendance.anSession')}</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">{t('erp.attendance.workDone')}</th>
                <th className="py-2.5 pl-3 w-24">{t('erp.attendance.workUnits')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200/60 dark:divide-stone-800/60">
              {employees.map((emp) => {
                const row = sheet[emp._id] || {};
                const derivedStatus =
                  row.fnPresent && row.anPresent ? 'Present' : row.fnPresent || row.anPresent ? 'Half-Day' : 'Absent';
                return (
                  <tr key={emp._id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <img src={emp.photo || '/images/employees/emp-01.svg'} alt={emp.name} className="w-8 h-8 rounded-lg" />
                        <div>
                          <div className="font-bold">{emp.name}</div>
                          <div className="text-xs text-stone-400">{emp.employeeCode} • {formatCurrency(emp.dailyWage)}/day</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(row.fnPresent)}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, [emp._id]: { ...p[emp._id], fnPresent: e.target.checked } }))
                        }
                        className="w-5 h-5 accent-earth-forest"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(row.anPresent)}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, [emp._id]: { ...p[emp._id], anPresent: e.target.checked } }))
                        }
                        className="w-5 h-5 accent-earth-forest"
                      />
                    </td>
                    <td className="py-3 px-3 text-xs font-bold">{derivedStatus}</td>
                    <td className="py-3 px-3">
                      <input
                        type="text"
                        placeholder={lang === 'ta' ? 'இன்றைய பணி...' : 'Work completed...'}
                        value={row.workDone || ''}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, [emp._id]: { ...p[emp._id], workDone: e.target.value } }))
                        }
                        className="input-field min-h-[38px] py-1.5 text-xs"
                      />
                    </td>
                    <td className="py-3 pl-3">
                      <input
                        type="number"
                        min="0"
                        value={row.workUnits ?? 0}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, [emp._id]: { ...p[emp._id], workUnits: e.target.value } }))
                        }
                        className="input-field min-h-[38px] py-1.5 text-xs text-center"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Monthly Summary */}
      <div className="space-y-3">
        <h2 className="font-extrabold text-lg">
          {t('erp.attendance.monthlySummary')} ({summaryMonth})
        </h2>
        <DataTable columns={monthlyColumns} rows={monthlySummary} searchable={false} />
      </div>
    </div>
  );
}
