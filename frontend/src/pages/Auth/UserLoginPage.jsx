import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { CLUSTER_LIST, getClusterMeta } from '../../config/clusters';
import ClusterIcon from '../../components/ClusterIcon';
import NavbarShell from '../../components/NavbarShell';
import PasswordInput from '../../components/PasswordInput';
import { pickLangText } from '../../utils/format';

export default function UserLoginPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const [searchParams] = useSearchParams();
  const initialCluster = searchParams.get('cluster') || 'pottery';
  const [selectedCluster, setSelectedCluster] = useState(initialCluster);
  const [submitting, setSubmitting] = useState(false);

  const { loginSession } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, setValue } = useForm({
    defaultValues: {
      email: `${initialCluster}@kottravai.ai`,
      password: '',
    },
  });

  const activeMeta = getClusterMeta(selectedCluster);

  const handleClusterPick = (clusterId) => {
    setSelectedCluster(clusterId);
    setValue('email', `${clusterId}@kottravai.ai`);
  };

  const fillDemo = () => {
    setValue('email', `${selectedCluster}@kottravai.ai`);
    setValue('password', 'Cluster@123');
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const res = await api.post('/auth/user/login', {
        email: values.email,
        password: values.password,
        clusterId: selectedCluster,
      });
      const { token, user } = res.data.data;
      loginSession(token, user);
      toast.success(res.data.message);
      navigate('/erp');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <NavbarShell brandSubtitle={pickLangText(activeMeta, lang)} accentBgClass={activeMeta.gradientClass}>
      <div className="max-w-2xl mx-auto py-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 dark:text-stone-300 mb-4 hover:text-earth-terracotta">
          <ArrowLeft className="w-4 h-4" />
          <span>{t('common.backHome')}</span>
        </Link>

        <div className="glass-card p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold">{t('auth.userLoginTitle')}</h1>
            <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">{t('auth.selectCluster')}</p>
          </div>

          {/* 4-Cluster Picker */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {CLUSTER_LIST.map((cluster) => {
              const active = cluster.id === selectedCluster;
              return (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => handleClusterPick(cluster.id)}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                    active
                      ? `border-transparent bg-gradient-to-br ${cluster.gradientClass} text-white shadow-md scale-[1.02]`
                      : 'border-stone-200 dark:border-stone-800 bg-white/60 dark:bg-stone-900/50 hover:border-stone-300'
                  }`}
                >
                  <ClusterIcon clusterId={cluster.id} className="w-6 h-6 mb-2" />
                  <div className="text-xs font-extrabold leading-snug break-words">
                    {pickLangText(cluster, lang)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Demo Helper */}
          <div className="p-3.5 rounded-xl bg-stone-100/80 dark:bg-stone-800/60 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Sparkles className="w-4 h-4 text-earth-terracotta" />
              <span>
                Demo: <code className="font-mono">{selectedCluster}@kottravai.ai</code> / <code className="font-mono">Cluster@123</code>
              </span>
            </div>
            <button type="button" onClick={fillDemo} className="btn-secondary text-xs min-h-[34px] py-1 px-3">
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

            <button
              type="submit"
              disabled={submitting}
              className={`w-full min-h-[46px] rounded-xl font-semibold text-white bg-gradient-to-r ${activeMeta.gradientClass} shadow-md hover:opacity-95 transition`}
            >
              {submitting ? t('common.loading') : t('landing.userLoginBtn')}
            </button>
          </form>
        </div>
      </div>
    </NavbarShell>
  );
}
