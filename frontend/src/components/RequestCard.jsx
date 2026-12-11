import { motion } from 'framer-motion';
import { StatusBadge } from './FeedbackStates';

export default function RequestCard({ code, title, subtitle, status, meta, children, footer }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-5 space-y-4 border-l-4 border-l-earth-terracotta"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <span className="text-xs font-mono font-bold text-earth-terracotta dark:text-amber-400">
            {code}
          </span>
          <h4 className="text-base font-bold text-stone-900 dark:text-stone-100 break-words">{title}</h4>
          {subtitle && (
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {meta}
          <StatusBadge status={status} />
        </div>
      </div>

      {children}

      {footer && (
        <div className="pt-3 border-t border-stone-200/70 dark:border-stone-800 flex flex-wrap gap-2 justify-end">
          {footer}
        </div>
      )}
    </motion.div>
  );
}
