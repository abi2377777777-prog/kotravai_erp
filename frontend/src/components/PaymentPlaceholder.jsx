import { CreditCard, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * Explicit gateway slot component so Razorpay/UPI/Stripe can be plugged in later
 * while keeping paymentStatus = "skipped" during pilot rollout.
 */
export default function PaymentPlaceholder({ amount, children }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border-2 border-dashed border-amber-400/70 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-2">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-300 font-bold text-sm">
          <CreditCard className="w-5 h-5" />
          <span>{t('common.paymentComingSoon')}</span>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
          <ShieldCheck className="w-3.5 h-3.5 text-earth-forest" />
          paymentStatus: skipped
        </span>
      </div>
      <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
        {t('common.paymentPlaceholderDesc')}
      </p>
      {amount !== undefined && (
        <div className="text-xs font-semibold text-stone-700 dark:text-stone-200">
          {t('common.total')}: ₹{Number(amount || 0).toLocaleString('en-IN')}
        </div>
      )}
      {children}
    </div>
  );
}
