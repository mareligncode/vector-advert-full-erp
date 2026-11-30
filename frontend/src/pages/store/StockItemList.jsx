import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Boxes,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Edit2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  Layers,
  ArrowRight,
  Info
} from 'lucide-react';
import inventoryService, { STOCK_CATEGORIES, ITEM_TYPES, UNIT_TYPES } from '../../services/inventoryService';

export default function StockItemList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form State
  const initialForm = {
    name: '',
    code: '',
    itemType: 'inventory',
    category: 'Printing Media',
    unit: 'roll',
    baseUnit: 'meter',
    multiplierNumerator: 50,
    multiplierDenominator: 1,
    unitCost: 0,
    minReorderLevel: 5,
    safetyStock: 2,
    maxStockLevel: 100,
    barcode: '',
    description: ''
  };
  const [formData, setFormData] = useState(initialForm);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const params = {};
      if (selectedCategory) params.category = selectedCategory;
      if (searchTerm) params.search = searchTerm;
      const res = await inventoryService.getStockItems(params);
      setItems(res.data || []);
    } catch (err) {
      console.error('Failed to fetch stock items:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to load stock items');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [selectedCategory]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchItems();
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData(initialForm);
    setErrorMsg('');
    setSuccessMsg('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name || '',
      code: item.code || '',
      itemType: item.itemType || 'inventory',
      category: item.category || 'Printing Media',
      unit: item.unit || 'roll',
      baseUnit: item.baseUnit || 'meter',
      multiplierNumerator: item.multiplierNumerator ?? 1,
      multiplierDenominator: item.multiplierDenominator ?? 1,
      unitCost: item.unitCost || 0,
      minReorderLevel: item.minReorderLevel || 5,
      safetyStock: item.safetyStock || 2,
      maxStockLevel: item.maxStockLevel || 100,
      barcode: item.barcode || '',
      description: item.description || ''
    });
    setErrorMsg('');
    setSuccessMsg('');
    setModalOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? '' : Number(value)) : value
    }));
  };

  const calculatedMultiplier =
    formData.multiplierDenominator && Number(formData.multiplierDenominator) !== 0
      ? Number((Number(formData.multiplierNumerator || 1) / Number(formData.multiplierDenominator)).toFixed(4))
      : 1;

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      const payload = {
        ...formData,
        multiplier: calculatedMultiplier,
        baseUnitCost:
          calculatedMultiplier > 0 ? Number((Number(formData.unitCost || 0) / calculatedMultiplier).toFixed(4)) : 0
      };

      if (editingItem) {
        await inventoryService.updateStockItem(editingItem._id, payload);
        setSuccessMsg('Stock item updated successfully!');
      } else {
        await inventoryService.createStockItem(payload);
        setSuccessMsg('Stock item created successfully!');
      }

      setModalOpen(false);
      fetchItems();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save item');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Boxes className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የእቃዎች ዝርዝርና ካታሎግ' : 'Master Stock Catalog'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Raw materials, printing vinyl rolls, acrylic sheets, inks, profile metals, and workshop supplies.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchItems}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>{isAmharic ? 'አዲስ እቃ ጨምር' : 'Add Stock Item'}</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search & Category Filter Controls */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col sm:flex-row items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 w-full relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={isAmharic ? 'በእቃ ስም፣ ኮድ ወይም ባርኮድ ፈልግ...' : 'Search by item name, SKU code or barcode...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#00ced1]"
          />
        </form>

        <div className="w-full sm:w-64 relative">
          <Filter className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1] cursor-pointer appearance-none"
          >
            <option value="">{isAmharic ? 'ሁሉም ምድቦች (All Categories)' : 'All Categories'}</option>
            {STOCK_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Items Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">Loading master stock items...</div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            No stock items found matching your criteria. Click "Add Stock Item" to create one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">Item Code &amp; Name</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Unit Conversion (Multiplier)</th>
                  <th className="pb-3 text-right">Standard Cost</th>
                  <th className="pb-3 text-right">Reorder Min</th>
                  <th className="pb-3 text-right pr-1">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pl-1 font-medium text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-lg bg-[#00ced1]/10 text-[#00ced1] shrink-0">
                          <Boxes className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-mono text-[11px] text-[#00ced1] block font-bold">{item.code}</span>
                          <span className="font-semibold text-slate-900 dark:text-white">{item.name}</span>
                          {item.barcode && (
                            <span className="text-[10px] text-slate-400 block font-mono">Barcode: {item.barcode}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 text-slate-600 dark:text-slate-300">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                        {item.category || 'General'}
                      </span>
                    </td>

                    {/* Rational Multiplier conversion view */}
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        <span className="font-bold text-slate-800 dark:text-slate-200">1 {item.unit}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#00ced1]" />
                        <span className="text-[#00ced1] font-bold">
                          {item.multiplier || 1} {item.baseUnit || item.unit}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Ratio: {item.multiplierNumerator || 1}/{item.multiplierDenominator || 1}
                      </div>
                    </td>

                    <td className="py-3.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                      ETB {Number(item.unitCost || 0).toLocaleString()}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        ETB {Number(item.baseUnitCost || 0).toFixed(2)} / {item.baseUnit || item.unit}
                      </span>
                    </td>

                    <td className="py-3.5 text-right">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-500 font-mono font-bold text-[11px]">
                        {item.minReorderLevel || 5} {item.unit}
                      </span>
                    </td>

                    <td className="py-3.5 pr-1 text-right">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                        title="Edit Item"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Create / Edit Stock Item */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Boxes className="w-5 h-5 text-[#00ced1]" />
                <span>{editingItem ? 'Edit Stock Item' : 'Register New Master Stock Item'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleFormSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Item Name *</label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleFormChange}
                    placeholder="e.g. StarFlex 440g Frontlit Banner"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Item Code / SKU (Auto if blank)
                  </label>
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleFormChange}
                    placeholder="e.g. RAW-VN-001"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Category *</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    {STOCK_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Item Type *</label>
                  <select
                    name="itemType"
                    value={formData.itemType}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Rational Multiplier & Unit Relationship Box */}
              <div className="p-4 rounded-2xl bg-[#00ced1]/5 border border-[#00ced1]/20 space-y-3">
                <div className="flex items-center gap-2 text-[#00ced1] font-bold">
                  <Info className="w-4 h-4" />
                  <span>Dual Unit Conversion &amp; Rational Multiplier</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Defines how packaged purchase units translate to consumption base units (e.g., 1 roll = 50 meters, or 1 box = 100 screws).
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Package Unit</label>
                    <select
                      name="unit"
                      value={formData.unit}
                      onChange={handleFormChange}
                      className="w-full p-2 rounded-xl bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      {UNIT_TYPES.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Base Unit</label>
                    <select
                      name="baseUnit"
                      value={formData.baseUnit}
                      onChange={handleFormChange}
                      className="w-full p-2 rounded-xl bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      {UNIT_TYPES.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Numerator</label>
                    <input
                      type="number"
                      step="any"
                      name="multiplierNumerator"
                      value={formData.multiplierNumerator}
                      onChange={handleFormChange}
                      className="w-full p-2 rounded-xl bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Denominator</label>
                    <input
                      type="number"
                      step="any"
                      name="multiplierDenominator"
                      value={formData.multiplierDenominator}
                      onChange={handleFormChange}
                      className="w-full p-2 rounded-xl bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-[#121c2e] border border-[#00ced1]/30 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Live Relationship:</span>
                  <span className="font-mono font-bold text-[#00ced1]">
                    1 {formData.unit} = {calculatedMultiplier} {formData.baseUnit}
                  </span>
                </div>
              </div>

              {/* Pricing & Reorder thresholds */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Standard Unit Cost (ETB)
                  </label>
                  <input
                    type="number"
                    step="any"
                    name="unitCost"
                    value={formData.unitCost}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Reorder Minimum Alert
                  </label>
                  <input
                    type="number"
                    name="minReorderLevel"
                    value={formData.minReorderLevel}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Barcode / Scanner ID
                  </label>
                  <input
                    type="text"
                    name="barcode"
                    value={formData.barcode}
                    onChange={handleFormChange}
                    placeholder="e.g. 6009876543210"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Item Description</label>
                <textarea
                  name="description"
                  rows={2}
                  value={formData.description}
                  onChange={handleFormChange}
                  placeholder="Material specs, manufacturer, thickness, grain, usage instructions..."
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold hover:opacity-95 shadow-md shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Register Stock Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
