import { useState, useMemo } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState, SkeletonGrid } from './FeedbackStates';

export default function DataTable({ columns, rows = [], loading = false, searchable = true, emptyTitle }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  const filteredRows = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((row) =>
      columns.some((col) => {
        const raw = col.accessor ? col.accessor(row) : row[col.key];
        return String(raw ?? '').toLowerCase().includes(q);
      })
    );
  }, [rows, columns, query]);

  if (loading) return <SkeletonGrid count={4} />;

  return (
    <div className="glass-card overflow-hidden">
      {searchable && (
        <div className="p-4 border-b border-stone-200/70 dark:border-stone-800 flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('common.search')}
              className="input-field pl-10 py-2 min-h-[40px]"
            />
          </div>
          <span className="text-xs text-stone-500 dark:text-stone-400 ml-auto">
            {filteredRows.length} {filteredRows.length === 1 ? 'item' : 'items'}
          </span>
        </div>
      )}

      {filteredRows.length === 0 ? (
        <div className="p-6">
          <EmptyState title={emptyTitle || t('common.noData')} />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-100/70 dark:bg-stone-900/60 border-b border-stone-200 dark:border-stone-800">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 whitespace-nowrap"
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200/60 dark:divide-stone-800/60 text-sm">
              {filteredRows.map((row, idx) => (
                <tr
                  key={row._id || row.id || idx}
                  className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors"
                >
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3.5 text-stone-800 dark:text-stone-200">
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
