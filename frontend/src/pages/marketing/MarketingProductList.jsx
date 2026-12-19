import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Trash2, Edit2, X } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES, ROLES } from '../../utils/rbac';
import { StatusBadge, formatDate, formatBirr } from './components/MarketingBadges';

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
  const isLead = hasAnyRole(user, [...MARKETING_LEAD_ROLES, ROLES.STOREKEEPER, ROLES.CAO]);
  const isStoreMode = mode === 'store';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await marketingService.productSnapshots.list({ search: search || undefined });
      if (res.success) setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      snapshotDate: form.snapshotDate || undefined,
      stockQuantity: Number(form.stockQuantity || 0),
      availableStockQuantity: Number(form.availableStockQuantity || 0),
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
                  'Register and manage marketing stock — synced directly with Marketing Product Snapshots'
                )
              : t(
                  'marketing.products.subtitle',
                  'Available stock & VAT-inclusive pricing snapshots for marketing campaigns'
                )}
          </p>
        </div>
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
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.products.searchPlaceholder', 'Search product code, name, or description...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.products.codeCol', 'Code')}</th>
                <th className="py-3 px-4">{t('marketing.products.nameCol', 'Product Name')}</th>
                <th className="py-3 px-4">{t('marketing.products.unitCol', 'Unit')}</th>
                <th className="py-3 px-4">{t('marketing.products.stockCol', 'Stock / Available')}</th>
                <th className="py-3 px-4">{t('marketing.products.priceVatCol', 'Price (VAT Incl.)')}</th>
                <th className="py-3 px-4">{t('marketing.common.priority', 'Priority')}</th>
                <th className="py-3 px-4">{t('marketing.products.dateCol', 'Snapshot Date')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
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
                        <div className="text-[10px] text-slate-400 truncate max-w-[220px]">
                          {item.productDescription}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">{item.measurementUnit || '—'}</td>
                    <td className="py-3 px-4">
                      {item.stockQuantity ?? 0} /{' '}
                      <span className="font-bold text-[#00ced1]">
                        {item.availableStockQuantity ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold">{formatBirr(item.unitPriceWithVAT)}</td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.priority} />
                    </td>
                    <td className="py-3 px-4 text-slate-500">{formatDate(item.snapshotDate)}</td>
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
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {isLead && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm('Delete snapshot?')) {
                                await marketingService.productSnapshots.remove(item._id);
                                fetchItems();
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.productName}` : 'New Product Snapshot'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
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
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('marketing.products.descLabel', 'Product Description')}
                </label>
                <textarea
                  rows={2}
                  placeholder="Enter product description"
                  value={form.productDescription}
                  onChange={(e) => setForm({ ...form, productDescription: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.unitLabel', 'Measurement Unit')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. pcs, m2"
                    value={form.measurementUnit}
                    onChange={(e) => setForm({ ...form, measurementUnit: e.target.value })}
                    className="brand-input"
                  />
                </div>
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
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.stockQtyLabel', 'Stock Quantity')}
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
                    {t('marketing.products.availQtyLabel', 'Available Quantity')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.availableStockQuantity}
                    onChange={(e) => setForm({ ...form, availableStockQuantity: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('marketing.products.priceVatLabel', 'Unit Price (VAT Incl.)')}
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
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold"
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
    </div>
  );
}
