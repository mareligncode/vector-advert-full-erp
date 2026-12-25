import { useState, useMemo } from 'react';

const flattenValue = (val) => {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (Array.isArray(val)) {
    return val.map(flattenValue).join(' ');
  }
  if (typeof val === 'object') {
    return Object.values(val).map(flattenValue).join(' ');
  }
  return '';
};

export default function useSearchPagination(
  items = [],
  { searchExtractor = null, initialRowsPerPage = 10 } = {}
) {
  const [searchTerm, setSearchTermState] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPageState] = useState(initialRowsPerPage);

  const setSearchTerm = (val) => {
    setSearchTermState(val);
    setPage(1);
  };

  const setRowsPerPage = (size) => {
    setRowsPerPageState(Number(size) || 10);
    setPage(1);
  };

  const filteredItems = useMemo(() => {
    const safeItems = Array.isArray(items) ? items : [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return safeItems;
    return safeItems.filter((item) => {
      if (typeof searchExtractor === 'function') {
        const extracted = searchExtractor(item);
        return String(extracted || '').toLowerCase().includes(q);
      }
      return flattenValue(item).toLowerCase().includes(q);
    });
  }, [items, searchTerm, searchExtractor]);

  const totalItems = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / rowsPerPage));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filteredItems.slice(start, start + rowsPerPage);
  }, [filteredItems, safePage, rowsPerPage]);

  return {
    searchTerm,
    setSearchTerm,
    page: safePage,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    filteredItems,
    paginatedItems,
    totalItems,
    totalPages
  };
}
