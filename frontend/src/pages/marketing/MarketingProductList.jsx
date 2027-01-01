import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, Edit2, X, Lock, Paperclip } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import { UNIT_TYPES } from '../../services/inventoryService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import { StatusBadge, formatDate, formatBirr } from './components/MarketingBadges';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';

const EMPTY_FORM = {
  productCode: '',
  snapshotDate: '',
  productName: '',
  productDescription: '',
  measurementUnit: 'pcs',
  stockQuantity: 0,
  availableStockQuantity: 0,
  unitPriceWithVAT: 0,
  priority: 'medium'
};

export default function MarketingProductList({ mode = 'marketing' }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  // Only Marketing Head, COO, and CEO can create/update/delete Marketing Products.
  // Storekeeper (and Marketing Staff / CAO) have read-only view access.
  const canManageProducts = hasAnyRole(user, MARKETING_LEAD_ROLES);
  const isStoreMode = mode === 'store';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await marketingService.productSnapshots.list({ limit: 500 });
      if (res.success) setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    filteredItems,
    paginatedItems,
    totalItems
  } = useSearchPagination(items, {
    searchExtractor: (it) =>
      [it.productCode, it.productName, it.productDescription, it.measurementUnit, it.priority].join(' ')
  });

  const proformaGrandTotal = useMemo(
    () =>
      filteredItems.reduce(
        (sum, it) => sum + Number(it.stockQuantity ?? it.availableStockQuantity ?? 0) * Number(it.unitPriceWithVAT || 0),
        0
      ),
    [filteredItems]
  );

  const formAmountPreview =
    Number(form.stockQuantity || 0) * Number(form.unitPriceWithVAT || 0);

  const unitOptions = useMemo(() => {
    const base = UNIT_TYPES.map((u) => {
      const value = typeof u === 'string' ? u : u.value;
      const label =
        typeof u === 'string'
          ? u.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
          : u.label || value;
      return { value, label };
    });
    const current = (form.measurementUnit || '').trim();
    if (current && !base.some((u) => u.value === current)) {
      base.unshift({ value: current, label: current });
    }
    return base;
  }, [form.measurementUnit]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canManageProducts) return;
    const payload = {
      ...form,
      snapshotDate: form.snapshotDate || undefined,
      stockQuantity: Number(form.stockQuantity || 0),
      availableStockQuantity: Number(form.stockQuantity || 0),
      unitPriceWithVAT: Number(form.unitPriceWithVAT || 0)
    };
    if (editing) {
      await marketingService.productSnapshots.update(editing._id, payload);
    } else {
      await marketingService.productSnapshots.create(payload);
    }
    setModalOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    fetchItems();
  };

  const colSpan = canManageProducts ? 8 : 7;

  return (
    <div className={isStoreMode ? 'p-4 sm:p-6 lg:p-8 space-y-5' : 'space-y-5'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {isStoreMode
              ? t('store.marketingStock.title', 'Marketing Stock')
              : t('marketing.nav.products', 'Product Snapshots')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isStoreMode
              ? t(
                  'store.marketingStock.subtitle',
                  'View marketing product availability and proforma pricing (managed by Marketing Head & COO)'
                )
              : t(
                  'marketing.products.subtitle',
                  'Proforma-format product pricing with available stock & VAT-inclusive amounts'
                )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!canManageProducts && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 dark:text-slate-400">
              <Lock className="w-3.5 h-3.5" />
              <span>{t('marketing.products.viewOnly', 'View Only')}</span>
            </span>
          )}
          {canManageProducts && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm(EMPTY_FORM);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('marketing.products.newBtn', 'New Snapshot')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Search */}
      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t(
            'marketing.products.searchPlaceholder',
            'Search product code, name, unit, or description...'
          )}
          className="flex-1 max-w-md"
        />
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {t('marketing.products.proformaTotalLabel', 'Proforma Total (VAT Incl.):')}{' '}
          <span className="font-mono font-black text-emerald-500">{formatBirr(proformaGrandTotal)}</span>
        </div>
      </div>

      {/* Proforma Format Table */}
      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.products.codeCol', 'Code')}</th>
                <th className="py-3 px-4">{t('marketing.products.nameCol', 'Product Name')}</th>
                <th className="py-3 px-4">{t('marketing.products.unitCol', 'Unit')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.products.availableStockCol', 'Available Stock')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.products.priceVatCol', 'U.Price with VAT')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.products.amountCol', 'Amount (Proforma)')}</th>
                <th className="py-3 px-4">{t('marketing.products.dateCol', 'Date / Priority')}</th>
                {canManageProducts && (
                  <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={colSpan} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const qty = Number(item.stockQuantity ?? item.availableStockQuantity ?? 0);
                  const unitPrice = Number(item.unitPriceWithVAT ?? 0);
                  const proformaAmount = qty * unitPrice;

                  return (
                    <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                        {item.productCode || '—'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{item.productName}</span>
                          {item.stockItemId && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] border border-[#00ced1]/30">
                              {t('marketing.products.storeSynced', 'Store Synced')}
                            </span>
                          )}
                        </div>
                        {item.productDescription && (
                          <div className="text-[10px] font-normal text-slate-400 truncate max-w-[240px]">
                            {item.productDescription}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium uppercase text-[11px]">
                        {item.measurementUnit || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="font-mono font-bold text-[#00ced1]">{qty.toLocaleString()}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {formatBirr(unitPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-500">
                        {formatBirr(proformaAmount)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[11px] text-slate-500 mb-0.5">{formatDate(item.snapshotDate)}</div>
                        <StatusBadge value={item.priority} />
                      </td>
                      {canManageProducts && (
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(item);
                                setForm({
                                  productCode: item.productCode || '',
                                  snapshotDate: item.snapshotDate ? item.snapshotDate.slice(0, 10) : '',
                                  productName: item.productName || '',
                                  productDescription: item.productDescription || '',
                                  measurementUnit: item.measurementUnit || 'pcs',
                                  stockQuantity: item.stockQuantity ?? 0,
                                  availableStockQuantity: item.availableStockQuantity ?? 0,
                                  unitPriceWithVAT: item.unitPriceWithVAT ?? 0,
                                  priority: item.priority || 'medium'
                                });
                                setModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
                              title={t('common.edit', 'Edit')}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEvidenceTarget(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#00ced1] cursor-pointer"
                              title="Attachments (Evidence)"
                            >
                              <Paperclip className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (window.confirm('Delete snapshot?')) {
                                  await marketingService.productSnapshots.remove(item._id);
                                  fetchItems();
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 cursor-pointer"
                              title={t('common.delete', 'Delete')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredItems.length > 0 && (
              <tfoot className="bg-slate-50 dark:bg-[#152238] border-t border-slate-200 dark:border-slate-800">
                <tr>
                  <td colSpan={5} className="py-3 px-4 text-right font-bold uppercase text-[11px] text-slate-500">
                    {t('marketing.products.grandTotal', 'Proforma Grand Total (incl. VAT)')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-black text-sm text-emerald-500">
                    {formatBirr(proformaGrandTotal)}
                  </td>
                  <td colSpan={canManageProducts ? 2 : 1} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <TablePagination
          totalItems={totalItems}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={setRowsPerPage}
          className="px-4 pb-4 mt-0"
        />
      </div>

      {/* Create / Edit Modal (Marketing Head, COO, CEO only) */}
      {modalOpen && canManageProducts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.productName}` : 'New Product Snapshot'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.codeLabel', 'Product Code')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MKT-001"
                    value={form.productCode}
                    onChange={(e) => setForm({ ...form, productCode: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.dateLabel', 'Snapshot Date')}
                  </label>
                  <input
                    type="date"
                    value={form.snapshotDate}
                    onChange={(e) => setForm({ ...form, snapshotDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('marketing.products.nameLabel', 'Product Name *')}
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter product name"
                  value={form.productName}
                  onChange={(e) => setForm({ ...form, productName: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.unitLabel', 'Unit *')}
                  </label>
                  <select
                    required
                    value={form.measurementUnit}
                    onChange={(e) => setForm({ ...form, measurementUnit: e.target.value })}
                    className="brand-input"
                  >
                    {unitOptions.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.availQtyLabel', 'Available Stock')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.stockQuantity}
                    onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.priceVatLabel', 'U.Price with VAT')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={form.unitPriceWithVAT}
                    onChange={(e) => setForm({ ...form, unitPriceWithVAT: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.common.priority', 'Priority')}
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="brand-input"
                  >
                    {['urgent', 'critical', 'high', 'medium', 'low'].map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.descLabel', 'Product Description')}
                  </label>
                  <input
                    type="text"
                    placeholder="Optional description"
                    value={form.productDescription}
                    onChange={(e) => setForm({ ...form, productDescription: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>

              {/* Proforma Amount Live Preview */}
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {t('marketing.products.amountPreview', 'Amount (Available Stock × U.Price with VAT)')}
                </span>
                <span className="font-mono font-black text-sm text-emerald-500">
                  {formatBirr(formAmountPreview)}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-bold cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {evidenceTarget && (
        <EvidenceDrawer
          isOpen={Boolean(evidenceTarget)}
          onClose={() => setEvidenceTarget(null)}
          entityType="MarketingProductSnapshot"
          entityId={evidenceTarget._id}
          entityTitle={`Marketing Product — ${evidenceTarget.productName || evidenceTarget.productCode || evidenceTarget._id}`}
        />
      )}
    </div>
  );
}
