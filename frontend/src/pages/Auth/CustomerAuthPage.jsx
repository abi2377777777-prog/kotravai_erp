import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ShoppingBag, ArrowLeft, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import NavbarShell from '../../components/NavbarShell';
import AddressLocationPicker from '../../components/AddressLocationPicker';
import PasswordInput from '../../components/PasswordInput';

export default function CustomerAuthPage({ mode = 'login' }) {
  const { t, i18n } = useTranslation();
  const { loginSession, isAuthenticated, user, authLoading } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [address, setAddress] = useState('');

  const { register, handleSubmit, setValue } = useForm();

  // If customer already has a valid HttpOnly cookie session, go straight to /customer
  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.role === 'customer') {
      navigate('/customer', { replace: true });
    }
  }, [authLoading, isAuthenticated, user, navigate]);

  const fillDemo = () => {
    setValue('email', 'anitha@example.com');
    setValue('password', 'Customer@123');
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await api.post('/auth/customer/register', {
          name: values.name,
          email: values.email,
          phone: values.phone,
          password: values.password,
          address: address.trim(),
          preferredLanguage: i18n.language,
        });
        const { customer } = res.data.data;
        loginSession(null, { ...customer, role: 'customer' });
        toast.success(res.data.message);
        navigate('/customer');
      } else {
        const res = await api.post('/auth/customer/login', {
          email: values.email,
          password: values.password,
        });
        const { user: loggedCustomer } = res.data.data;
        loginSession(null, loggedCustomer);
        toast.success(res.data.message);
        navigate('/customer');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <NavbarShell brandSubtitle={t('landing.customerPortalTitle')} accentBgClass="from-earth-forest to-emerald-700">
      <div className="max-w-lg mx-auto py-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 dark:text-stone-300 mb-4 hover:text-earth-forest">
          <ArrowLeft className="w-4 h-4" />
          <span>{t('common.backHome')}</span>
        </Link>

        <div className="glass-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-earth-forest to-emerald-700 text-white flex items-center justify-center">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">
                {mode === 'register' ? t('auth.customerRegisterTitle') : t('auth.customerLoginTitle')}
              </h1>
              <p className="text-xs text-stone-500 dark:text-stone-400">{t('brand.name')}</p>
            </div>
          </div>

          {mode === 'login' && (
            <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-earth-forest dark:text-emerald-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Demo: <code className="font-mono">anitha@example.com</code> / <code className="font-mono">Customer@123</code></span>
              </div>
              <button type="button" onClick={fillDemo} className="btn-secondary text-xs min-h-[34px] py-1 px-3">
                {t('common.fillDemo')}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('auth.fullName')}</label>
                  <input className="input-field" {...register('name', { required: true })} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('auth.phone')}</label>
                  <input className="input-field" {...register('phone', { required: true })} />
                </div>
                <AddressLocationPicker
                  value={address}
                  onChange={setAddress}
                  label={t('auth.address')}
                  required
                />
              </>
            )}

            <div>
              <label className="block text-xs font-bold mb-1">{t('auth.email')}</label>
              <input
                type="email"
                placeholder="you@example.com"
                className="input-field"
                {...register('email', { required: true })}
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">{t('auth.password')}</label>
              <PasswordInput {...register('password', { required: true, minLength: 6 })} />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl font-semibold text-white bg-gradient-to-r from-earth-forest to-emerald-700 hover:opacity-95 shadow-md transition"
            >
              {submitting ? t('common.loading') : mode === 'register' ? t('common.register') : t('common.login')}
            </button>
          </form>

          <div className="text-center text-xs text-stone-500">
            {mode === 'login' ? (
              <Link to="/register/customer" className="font-bold text-earth-forest hover:underline">
                {t('landing.customerSignupBtn')}
              </Link>
            ) : (
              <Link to="/login/customer" className="font-bold text-earth-forest hover:underline">
                {t('landing.customerLoginBtn')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </NavbarShell>
  );
}
