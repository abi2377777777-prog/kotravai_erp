import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, Globe, LogOut, Menu, Moon, Sun, X, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';

export default function NavbarShell({
  brandSubtitle,
  navItems = [],
  accentBgClass = 'from-earth-terracotta to-amber-700',
  children,
}) {
  const { t, i18n } = useTranslation();
  const { user, logout, changeLanguage } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const { notifications, unreadCount, markAsRead } = useSocket();
  const navigate = useNavigate();

  const [bellOpen, setBellOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleLanguage = () => {
    const next = i18n.language === 'ta' ? 'en' : 'ta';
    changeLanguage(next);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-earth-cream dark:bg-earth-charcoal">
      <header className="sticky top-0 z-40 backdrop-blur-lg bg-white/85 dark:bg-earth-clayDark/90 border-b border-stone-200/80 dark:border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${accentBgClass} text-white flex items-center justify-center font-extrabold shadow-md`}>
                கொ
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="font-extrabold text-stone-900 dark:text-stone-50 text-sm">
                  {t('brand.name')}
                </div>
                {brandSubtitle && (
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate max-w-[180px]">
                    {brandSubtitle}
                  </div>
                )}
              </div>
            </Link>
          </div>

          {/* Desktop Nav */}
          {navItems.length > 0 && (
            <nav className="hidden lg:flex items-center gap-1 overflow-x-auto">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition ${
                      isActive
                        ? `bg-gradient-to-r ${accentBgClass} text-white shadow-sm`
                        : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`
                  }
                >
                  {item.icon && <item.icon className="w-4 h-4" />}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          )}

          {/* Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-100 transition"
              title="Switch Tamil / English"
            >
              <Globe className="w-4 h-4 text-earth-terracotta" />
              <span>{i18n.language === 'ta' ? 'English' : 'தமிழ்'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[40px] w-10 rounded-xl flex items-center justify-center bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 transition"
              aria-label="Toggle dark mode"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {user && (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setBellOpen((o) => !o)}
                    className="relative min-h-[40px] w-10 rounded-xl flex items-center justify-center bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 transition"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {bellOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 glass-card p-3 z-50 max-h-96 overflow-y-auto">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-200 dark:border-stone-800">
                        <span className="text-sm font-bold">{t('common.notifications')}</span>
                        <button type="button" onClick={() => setBellOpen(false)} className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      {notifications.length === 0 ? (
                        <p className="text-xs text-stone-500 py-6 text-center">{t('common.allCaughtUp')}</p>
                      ) : (
                        <div className="space-y-2">
                          {notifications.map((n) => {
                            const id = n._id || n.id;
                            const msg = n.messages?.[i18n.language] || n.messages?.en;
                            return (
                              <div
                                key={id}
                                className={`p-2.5 rounded-xl text-xs border transition ${
                                  n.isRead
                                    ? 'bg-stone-50/60 dark:bg-stone-900/40 border-stone-200/50 dark:border-stone-800/50 text-stone-500'
                                    : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-stone-900 dark:text-stone-100'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="leading-relaxed">{msg}</p>
                                  {!n.isRead && (
                                    <button
                                      type="button"
                                      onClick={() => markAsRead(id)}
                                      className="p-1 rounded bg-white dark:bg-stone-800 text-earth-forest hover:bg-emerald-50 shrink-0"
                                      title="Mark read"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('common.logout')}</span>
                </button>
              </>
            )}

            {navItems.length > 0 && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen((m) => !m)}
                className="lg:hidden min-h-[40px] w-10 rounded-xl flex items-center justify-center bg-stone-100 dark:bg-stone-800"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && navItems.length > 0 && (
          <div className="lg:hidden px-4 pb-4 pt-2 border-t border-stone-200 dark:border-stone-800 flex flex-wrap gap-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold ${
                    isActive
                      ? `bg-gradient-to-r ${accentBgClass} text-white`
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200'
                  }`
                }
              >
                {item.icon && <item.icon className="w-4 h-4" />}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">{children}</main>
    </div>
  );
}
