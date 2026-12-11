import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Shield, ArrowLeft, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import NavbarShell from '../../components/NavbarShell';
import PasswordInput from '../../components/PasswordInput';

export default function AdminAuthPage() {
  const { t } = useTranslation();
  const { loginSession } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, setValue } = useForm();

  const fillDemo = () => {
    setValue('email', 'admin@kottravai.ai');
    setValue('password', 'KottravaiAdmin@2026');
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const res = await api.post('/auth/admin/login', values);
      const { token, user } = res.data.data;
      loginSession(token, user);
      toast.success(res.data.message);
      navigate('/admin');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <NavbarShell brandSubtitle="Kottravai Super Admin" accentBgClass="from-stone-800 to-stone-950">
      <div className="max-w-md mx-auto py-8">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 dark:text-stone-300 mb-4">
          <ArrowLeft className="w-4 h-4" />
          <span>{t('common.backHome')}</span>
        </Link>

        <div className="glass-card p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-stone-900 text-white flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">Kottravai Super Admin</h1>
              <p className="text-xs text-stone-500">Global ecosystem oversight</p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-stone-100 dark:bg-stone-800/60 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-earth-terracotta" />
              admin@kottravai.ai
            </span>
            <button type="button" onClick={fillDemo} className="btn-secondary min-h-[32px] py-1 px-2.5 text-xs">
              {t('common.fillDemo')}
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-bold mb-1">{t('auth.email')}</label>
              <input type="email" className="input-field" {...register('email', { required: true })} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t('auth.password')}</label>
              <PasswordInput {...register('password', { required: true })} />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? t('common.loading') : t('common.login')}
            </button>
          </form>
        </div>
      </div>
    </NavbarShell>
  );
}
