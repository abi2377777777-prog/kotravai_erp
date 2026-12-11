import { motion } from 'framer-motion';

export default function StatCard({ title, value, subtitle, icon: Icon, accentClass = 'from-earth-terracotta to-amber-700', trend }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      className="glass-card p-5 flex items-start justify-between gap-4"
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 break-words">
          {title}
        </p>
        <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-50 truncate">
          {value}
        </p>
        {subtitle && (
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 break-words">{subtitle}</p>
        )}
        {trend && <div className="mt-2">{trend}</div>}
      </div>
      {Icon && (
        <div className={`shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br ${accentClass} text-white flex items-center justify-center shadow-md`}>
          <Icon className="w-6 h-6" />
        </div>
      )}
    </motion.div>
  );
}
