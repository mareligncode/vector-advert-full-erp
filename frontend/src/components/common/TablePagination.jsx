import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export const PAGE_SIZE_OPTIONS = [5, 10, 15, 25, 50, 100];

export default function TablePagination({
  totalItems = 0,
  page = 1,
  rowsPerPage = 10,
  onPageChange,
  onRowsPerPageChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  className = ''
}) {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const totalPages = Math.max(1, Math.ceil(totalItems / rowsPerPage));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * rowsPerPage + 1;
  const end = Math.min(safePage * rowsPerPage, totalItems);

  const getPageNumbers = () => {
    const pages = [];
    const maxButtons = 5;
    let first = Math.max(1, safePage - Math.floor(maxButtons / 2));
    let last = Math.min(totalPages, first + maxButtons - 1);
    if (last - first + 1 < maxButtons) {
      first = Math.max(1, last - maxButtons + 1);
    }
    for (let i = first; i <= last; i += 1) {
      pages.push(i);
    }
    return pages;
  };

  if (totalItems === 0) return null;

  return (
    <div
      className={`pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 print:hidden ${className}`}
    >
      <div className="font-medium">
        {isAmharic
          ? `${totalItems.toLocaleString()} መዝገቦች ውስጥ ${start.toLocaleString()} - ${end.toLocaleString()} እየታዩ ነው`
          : `Showing ${start.toLocaleString()} to ${end.toLocaleString()} of ${totalItems.toLocaleString()} records`}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="flex items-center gap-1.5">
          <span>{isAmharic ? 'በገጽ ብዛት:' : 'Rows per page:'}</span>
          <select
            value={rowsPerPage}
            onChange={(e) => {
              const nextSize = Number(e.target.value);
              if (onRowsPerPageChange) {
                onRowsPerPageChange(nextSize);
              } else {
                onPageChange?.(1);
              }
            }}
            aria-label={isAmharic ? 'በገጽ ብዛት' : 'Rows per page'}
            className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold focus:outline-none focus:border-[#00ced1] cursor-pointer"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange?.(1)}
            aria-label="First page"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange?.(Math.max(1, safePage - 1))}
            aria-label="Previous page"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {getPageNumbers().map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange?.(num)}
              className={`min-w-[28px] h-7 px-2 rounded-lg font-mono font-bold text-[11px] border transition-colors cursor-pointer ${
                num === safePage
                  ? 'bg-[#00ced1] text-slate-950 border-[#00ced1]'
                  : 'border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-600 dark:text-slate-300'
              }`}
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange?.(Math.min(totalPages, safePage + 1))}
            aria-label="Next page"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange?.(totalPages)}
            aria-label="Last page"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
