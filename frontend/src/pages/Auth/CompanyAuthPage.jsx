import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Building2, ArrowLeft, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import NavbarShell from '../../components/NavbarShell';
import PasswordInput from '../../components/PasswordInput';

export default function CompanyAuthPage({ mode = 'login' }) {
  const { t, i18n } = useTranslation();
  const { loginSession } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm();

  const fillDemo = (email) => {
    setValue('email', email);
    setValue('password', 'Company@123');
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await api.post('/auth/company/register', {
          ...values,
          preferredLanguage: i18n.language,
        });
        const { token, company } = res.data.data;
        loginSession(token, { ...company, role: 'company' });
        toast.success(`${res.data.message} (${company.companyCode})`);
        navigate('/company');
      } else {
        const res = await api.post('/auth/company/login', values);
        const { token, user } = res.data.data;
        loginSession(token, user);
        toast.success(res.data.message);
        navigate('/company');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <NavbarShell brandSubtitle={t('landing.companyPortalTitle')} accentBgClass="from-earth-indigo to-blue-700">
      <div className="max-w-lg mx-auto py-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 dark:text-stone-300 mb-4 hover:text-earth-indigo">
          <ArrowLeft className="w-4 h-4" />
          <span>{t('common.backHome')}</span>
        </Link>

        <div className="glass-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-earth-indigo to-blue-700 text-white flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">
                {mode === 'register' ? t('auth.companyRegisterTitle') : t('auth.companyLoginTitle')}
              </h1>
              <p className="text-xs text-stone-500 dark:text-stone-400">{t('brand.company')}</p>
            </div>
          </div>

          {mode === 'login' && (
            <div className="p-3.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-earth-indigo dark:text-indigo-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('common.demoAccounts')}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => fillDemo('kaveri@suppliers.in')} className="text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-indigo-200 dark:border-stone-700 font-semibold hover:bg-indigo-100">
                  Kaveri Clay (KOT-C-0001)
                </button>
                <button type="button" onClick={() => fillDemo('madurai@loomcraft.in')} className="text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-indigo-200 dark:border-stone-700 font-semibold hover:bg-indigo-100">
                  Madurai Loom (KOT-C-0002)
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('auth.companyName')}</label>
                  <input className="input-field" {...register('name', { required: true })} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">{t('auth.phone')}</label>
                    <input className="input-field" {...register('phone', { required: true })} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{t('auth.gstNumber')}</label>
                    <input className="input-field" {...register('gstNumber', { required: true })} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('auth.address')}</label>
                  <input className="input-field" {...register('address', { required: true })} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('auth.description')}</label>
                  <textarea rows={2} className="input-field" {...register('description')} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('auth.logoUrl')}</label>
                  <input className="input-field" placeholder="https://..." {...register('logo')} />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold mb-1">{t('auth.email')}</label>
              <input type="email" className="input-field" {...register('email', { required: true })} />
              {errors.email && <span className="text-xs text-rose-500">Required</span>}
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('auth.password')}</label>
              <PasswordInput {...register('password', { required: true, minLength: 6 })} />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl font-semibold text-white bg-gradient-to-r from-earth-indigo to-blue-700 hover:opacity-95 shadow-md transition"
            >
              {submitting ? t('common.loading') : mode === 'register' ? t('common.register') : t('common.login')}
            </button>
          </form>

          <div className="text-center text-xs text-stone-500">
            {mode === 'login' ? (
              <Link to="/register/company" className="font-bold text-earth-indigo hover:underline">
                {t('landing.companyRegisterBtn')}
              </Link>
            ) : (
              <Link to="/login/company" className="font-bold text-earth-indigo hover:underline">
                {t('landing.companyLoginBtn')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </NavbarShell>
  );
}
