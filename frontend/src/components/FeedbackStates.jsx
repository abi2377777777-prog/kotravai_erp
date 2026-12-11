import { useTranslation } from 'react-i18next';

export function SkeletonGrid({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-card p-5 h-28 bg-stone-200/50 dark:bg-stone-800/50" />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  const { t } = useTranslation();
  return (
    <div className="glass-card p-10 flex flex-col items-center justify-center text-center">
      <svg className="w-24 h-24 text-earth-terracotta/70 mb-4" viewBox="0 0 120 120" fill="none">
        <circle cx="60" cy="60" r="48" className="fill-earth-sand dark:fill-stone-800" />
        <path
          d="M42 42 C42 34, 78 34, 78 42 L84 74 C84 86, 36 86, 36 74 Z"
          className="stroke-current"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M46 56 Q60 64 74 56" className="stroke-current" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
        {title || t('common.noData')}
      </h3>
      {description && (
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400 max-w-md">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const STATUS_STYLES = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  placed: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  accepted: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  partially_accepted: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
  in_production: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  in_progress: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  ready: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
  delivered: 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300',
  completed: 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300',
  pass: 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  fail: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  skipped: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300',
};

export function StatusBadge({ status }) {
  const cls = STATUS_STYLES[status] || 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300';
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${cls}`}>
      {String(status || '').replace(/_/g, ' ')}
    </span>
  );
}
