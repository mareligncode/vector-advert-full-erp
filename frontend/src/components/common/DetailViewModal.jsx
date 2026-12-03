import React, { useEffect } from 'react';
import { X, Info } from 'lucide-react';

/**
 * Reusable Detail View Modal for Store and Purchaser data tables.
 * Displays structured key-value sections and optional line-item tables.
 */
export default function DetailViewModal({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  icon: Icon = Info,
  sections = [],
  footerActions = null,
  maxWidth = 'max-w-2xl'
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`w-full ${maxWidth} bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-black text-slate-900 dark:text-white truncate">
                  {title}
                </h3>
                {badge?.label && (
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                      badge.className || 'bg-[#00ced1]/15 text-[#00ced1]'
                    }`}
                  >
                    {badge.label}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close detail view"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {sections.map((section, sIdx) => {
            if (!section || section.hidden) return null;

            if (section.type === 'table') {
              const rows = section.rows || [];
              const columns = section.columns || [];
              return (
                <div key={sIdx} className="space-y-2">
                  {section.title && (
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {section.title}
                    </h4>
                  )}
                  {rows.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-slate-500 text-center">
                      {section.emptyText || 'No items recorded.'}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-[#121c2e] text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            {columns.map((col, cIdx) => (
                              <th
                                key={cIdx}
                                className={`px-3 py-2.5 whitespace-nowrap ${
                                  col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                                }`}
                              >
                                {col.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                          {rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className={
                                row._highlight
                                  ? 'bg-emerald-500/10 font-semibold text-emerald-500 dark:text-emerald-400'
                                  : 'text-slate-700 dark:text-slate-300'
                              }
                            >
                              {columns.map((col, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-3 py-2.5 ${
                                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                                  } ${col.mono ? 'font-mono' : ''} ${col.bold ? 'font-bold' : ''}`}
                                >
                                  {row[col.key] !== undefined && row[col.key] !== null && row[col.key] !== ''
                                    ? row[col.key]
                                    : '—'}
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

            const visibleFields = (section.fields || []).filter((f) => f && !f.hidden);
            if (visibleFields.length === 0) return null;

            return (
              <div key={sIdx} className="space-y-2">
                {section.title && (
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {section.title}
                  </h4>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#070b12] border border-slate-200/80 dark:border-slate-800/80">
                  {visibleFields.map((field, fIdx) => {
                    const displayVal =
                      field.value !== undefined && field.value !== null && field.value !== ''
                        ? field.value
                        : '—';
                    return (
                      <div key={fIdx} className={field.span === 2 ? 'sm:col-span-2' : ''}>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                          {field.label}
                        </span>
                        <div
                          className={`text-xs text-slate-900 dark:text-slate-100 break-words ${
                            field.mono ? 'font-mono' : ''
                          } ${field.bold ? 'font-bold' : 'font-medium'} ${field.className || ''}`}
                        >
                          {displayVal}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0 bg-slate-50/50 dark:bg-[#0b1220]">
          {footerActions}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
