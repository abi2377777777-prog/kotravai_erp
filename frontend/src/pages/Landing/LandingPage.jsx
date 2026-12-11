import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Building2, Users, ShoppingBag, ArrowRight, Sparkles, Globe, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { CLUSTER_LIST } from '../../config/clusters';
import ClusterIcon from '../../components/ClusterIcon';
import { pickLangText } from '../../utils/format';

function TiltPortalCard({ children, accentBorder, delay = 0 }) {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rotateX: -y * 10, rotateY: x * 10 });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.99 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ rotateX: 0, rotateY: 0 })}
      style={{
        transformStyle: 'preserve-3d',
        transform: `perspective(900px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
        transition: 'transform 160ms ease-out',
      }}
      className={`glass-card p-6 sm:p-7 flex flex-col justify-between border-t-4 ${accentBorder} hover:shadow-xl`}
    >
      {children}
    </motion.div>
  );
}

function ArtisanPhotoCollage({ lang }) {
  return (
    <div className="grid grid-cols-2 gap-3.5 max-w-md mx-auto">
      {CLUSTER_LIST.map((cluster, idx) => (
        <motion.div
          key={cluster.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: idx * 0.08 }}
          whileHover={{ y: -4, scale: 1.03 }}
          className="relative rounded-2xl overflow-hidden shadow-lg aspect-[4/3] group border border-white/60 dark:border-stone-800"
        >
          <img
            src={cluster.image}
            alt={pickLangText(cluster, lang)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
            <span className="text-xs font-extrabold drop-shadow">{pickLangText(cluster, lang)}</span>
            <ClusterIcon clusterId={cluster.id} className="w-4 h-4 opacity-90" />
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const { changeLanguage } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const lang = i18n.language || 'en';

  return (
    <div className="min-h-screen bg-earth-cream dark:bg-earth-charcoal text-stone-900 dark:text-stone-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 backdrop-blur-lg bg-white/80 dark:bg-earth-clayDark/85 border-b border-stone-200/70 dark:border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-earth-terracotta to-amber-700 text-white flex items-center justify-center font-extrabold shadow-md">
              கொ
            </div>
            <div>
              <div className="font-extrabold text-base leading-tight">{t('brand.name')}</div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">{t('brand.company')}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeLanguage(lang === 'ta' ? 'en' : 'ta')}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 transition"
            >
              <Globe className="w-4 h-4 text-earth-terracotta" />
              <span>{lang === 'ta' ? 'English' : 'தமிழ்'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[40px] w-10 rounded-xl flex items-center justify-center bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 transition"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-12 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-7 space-y-5"
          >
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-100/80 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800">
              <Sparkles className="w-3.5 h-3.5" />
              {t('landing.heroBadge')}
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.15] text-stone-900 dark:text-white">
              {t('brand.name')}
            </h1>
            <p className="text-lg sm:text-xl font-semibold text-earth-terracotta dark:text-amber-400 leading-relaxed">
              {t('brand.tagline')}
            </p>
            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 max-w-2xl leading-relaxed">
              {t('brand.subTagline')}
            </p>
          </motion.div>

          <div className="lg:col-span-5">
            <ArtisanPhotoCollage lang={lang} />
          </div>
        </div>
      </section>

      {/* 3 Big Interactive Portal Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="mb-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold">{t('landing.choosePortal')}</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">{t('landing.choosePortalSub')}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <TiltPortalCard accentBorder="border-t-earth-indigo" delay={0.05}>
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-earth-indigo dark:text-indigo-300 flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold">{t('landing.companyPortalTitle')}</h3>
              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {t('landing.companyPortalDesc')}
              </p>
            </div>
            <div className="mt-6 space-y-2.5">
              <Link
                to="/login/company"
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-white bg-gradient-to-r from-earth-indigo to-blue-700 hover:opacity-95 shadow-md transition"
              >
                <span>{t('landing.companyLoginBtn')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/register/company" className="btn-secondary w-full text-sm">
                {t('landing.companyRegisterBtn')}
              </Link>
            </div>
          </TiltPortalCard>

          <TiltPortalCard accentBorder="border-t-earth-terracotta" delay={0.12}>
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-950/60 text-earth-terracotta dark:text-orange-300 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold">{t('landing.userPortalTitle')}</h3>
              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {t('landing.userPortalDesc')}
              </p>
            </div>
            <div className="mt-6">
              <Link to="/login/user" className="btn-primary w-full">
                <span>{t('landing.userLoginBtn')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </TiltPortalCard>

          <TiltPortalCard accentBorder="border-t-earth-forest" delay={0.18}>
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-earth-forest dark:text-emerald-300 flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold">{t('landing.customerPortalTitle')}</h3>
              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {t('landing.customerPortalDesc')}
              </p>
            </div>
            <div className="mt-6 space-y-2.5">
              <Link
                to="/login/customer"
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-white bg-gradient-to-r from-earth-forest to-emerald-700 hover:opacity-95 shadow-md transition"
              >
                <span>{t('landing.customerLoginBtn')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/register/customer" className="btn-secondary w-full text-sm">
                {t('landing.customerSignupBtn')}
              </Link>
            </div>
          </TiltPortalCard>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <h2 className="text-2xl font-extrabold mb-6">{t('landing.howItWorksTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { title: t('landing.step1Title'), desc: t('landing.step1Desc') },
            { title: t('landing.step2Title'), desc: t('landing.step2Desc') },
            { title: t('landing.step3Title'), desc: t('landing.step3Desc') },
          ].map((step, i) => (
            <div key={i} className="glass-card p-6 space-y-2">
              <h3 className="text-base font-extrabold text-earth-terracotta dark:text-amber-400">
                {step.title}
              </h3>
              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4 Distinct Artisan Clusters Photo Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="mb-6">
          <h2 className="text-2xl font-extrabold">{t('landing.clustersTitle')}</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">{t('landing.clustersSub')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {CLUSTER_LIST.map((cluster) => (
            <motion.div
              key={cluster.id}
              whileHover={{ y: -6 }}
              className={`glass-card overflow-hidden border-t-4 ${cluster.borderAccent} flex flex-col justify-between group`}
            >
              <div>
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={cluster.image}
                    alt={pickLangText(cluster, lang)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className={`absolute top-3 left-3 w-10 h-10 rounded-xl bg-gradient-to-br ${cluster.gradientClass} text-white flex items-center justify-center shadow-md`}>
                    <ClusterIcon clusterId={cluster.id} className="w-5 h-5" />
                  </div>
                </div>
                <div className="p-5 pb-3">
                  <h3 className="font-extrabold text-lg">{pickLangText(cluster, lang)}</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1.5 leading-relaxed">
                    {pickLangText(cluster, lang, 'descEn', 'descTa')}
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5">
                <Link
                  to={`/login/user?cluster=${cluster.id}`}
                  className={`w-full min-h-[42px] rounded-xl text-xs font-bold text-white bg-gradient-to-r ${cluster.gradientClass} inline-flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition`}
                >
                  <span>{t('landing.exploreCluster')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      <footer className="border-t border-stone-200/70 dark:border-stone-800 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 flex-wrap text-xs text-stone-500">
          <span>© 2026 {t('brand.company')} • {t('brand.name')}</span>
          <Link to="/login/admin" className="font-semibold hover:text-earth-terracotta transition">
            Kottravai Super Admin
          </Link>
        </div>
      </footer>
    </div>
  );
}
