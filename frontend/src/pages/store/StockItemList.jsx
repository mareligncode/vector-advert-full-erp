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
  Info,
  Eye,
  Megaphone
} from 'lucide-react';
import inventoryService, {
  STOCK_CATEGORIES,
  MARKETING_STOCK_CATEGORIES,
  ITEM_TYPES,
  UNIT_TYPES,
  STOCK_STATUS_LIST
} from '../../services/inventoryService';
import supplierCreditService from '../../services/supplierCreditService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import SearchableSelect from '../../components/common/SearchableSelect';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { Paperclip } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLES, hasAnyRole, MANAGEMENT_ROLES, FINANCIAL_VIEW_ROLES, STORE_MARKETING_ROLES } from '../../utils/rbac';

export default function StockItemList({ stockScope = 'general' }) {
  const isMarketing = stockScope === 'marketing';
  const activeCategories = isMarketing ? MARKETING_STOCK_CATEGORIES : STOCK_CATEGORIES;
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canManageStock = hasAnyRole(
    user,
    isMarketing ? STORE_MARKETING_ROLES : [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]
  );
  const canDelete = hasAnyRole(user, MANAGEMENT_ROLES);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.STOREKEEPER]);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [warehouses, setWarehouses] = useState([]);
  const [viewItem, setViewItem] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'StockItem',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (item) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'StockItem',
      entityId: item._id,
      entityTitle: `${item.name} (${item.code})`
    });
  };

  // Form State containing ALL backend model fields
  const initialForm = {
    name: '',
    code: '',
    description: '',
    category: isMarketing ? MARKETING_STOCK_CATEGORIES[0].value : 'Printing Media',
    itemType: 'inventory',
    unit: isMarketing ? 'pcs' : 'roll',
    baseUnit: isMarketing ? 'pcs' : 'meter',
    multiplierNumerator: isMarketing ? 1 : 50,
    multiplierDenominator: 1,
    reorderLevelQuantity: 5,
    minimumStockQuantity: 2,
    maximumStockQuantity: 100,
    initialQuantity: 0,
    unitCost: 0,
    defaultWarehouseId: '',
    supplierId: '',
    stockStatus: 'out_of_stock',
    status: 'active'
  };
  const [formData, setFormData] = useState(initialForm);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const params = { stockScope, limit: 1000 };
      if (selectedCategory) params.category = selectedCategory;
      const [res, whRes, supRes] = await Promise.allSettled([
        inventoryService.getStockItems(params),
        inventoryService.getWarehouses(),
        supplierCreditService.getSuppliers()
      ]);
      if (res.status === 'fulfilled') setItems(res.value.data || []);
      if (whRes.status === 'fulfilled') setWarehouses(whRes.value.data || []);
      if (supRes.status === 'fulfilled') setSuppliers(supRes.value.data || []);
    } catch (err) {
      console.error('Failed to fetch stock items:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to load stock items');
    } finally {
      setLoading(false);
    }
  };

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems,
    totalItems
  } = useSearchPagination(items, {
    searchExtractor: (it) =>
      [it.code, it.name, it.description, it.category, it.unit, it.baseUnit, it.stockStatus].join(' ')
  });

  useEffect(() => {
    setSelectedCategory('');
    setSearchTerm('');
  }, [stockScope]);

  useEffect(() => {
    fetchItems();
  }, [selectedCategory, stockScope]);

  const getNextItemCode = (prefix, existingItems = []) => {
    const year = new Date().getFullYear();
    const yearPattern = new RegExp(`^${prefix}-${year}-(\\d+)$`, 'i');
    const genericPattern = new RegExp(`^${prefix}-(?:\\d{4}-)?(\\d+)$`, 'i');
    let maxSeq = 0;
    existingItems.forEach((it) => {
      const m = String(it.code || '').trim().match(yearPattern) || String(it.code || '').trim().match(genericPattern);
      if (m && m[1]) {
        const n = parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    });
    return `${prefix}-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
  };

  const openCreateModal = () => {
    setEditingItem(null);
    const prefix = isMarketing ? 'MKT' : 'STK';
    setFormData({
      ...initialForm,
      code: getNextItemCode(prefix, items)
    });
    setErrorMsg('');
    setSuccessMsg('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name || '',
      code: item.code || '',
      description: item.description || '',
      category: item.category || (isMarketing ? MARKETING_STOCK_CATEGORIES[0].value : 'Printing Media'),
      itemType: item.itemType || 'inventory',
      unit: item.unit || 'roll',
      baseUnit: item.baseUnit || 'meter',
      multiplierNumerator: item.multiplierNumerator ?? 1,
      multiplierDenominator: item.multiplierDenominator ?? 1,
      reorderLevelQuantity: item.reorderLevelQuantity ?? item.minReorderLevel ?? 5,
      minimumStockQuantity: item.minimumStockQuantity ?? item.safetyStock ?? 2,
      maximumStockQuantity: item.maximumStockQuantity ?? item.maxStockLevel ?? 100,
      initialQuantity: item.initialQuantity || 0,
      unitCost: item.unitCost || 0,
      defaultWarehouseId: item.defaultWarehouseId?._id || item.defaultWarehouseId || '',
      supplierId: item.supplierId?._id || item.supplierId || '',
      stockStatus: item.stockStatus || 'out_of_stock',
      status: item.status || 'active'
    });
    setErrorMsg('');
    setSuccessMsg('');
    setModalOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const calculatedMultiplier =
    formData.multiplierDenominator && Number(formData.multiplierDenominator) !== 0
      ? Number((Number(formData.multiplierNumerator || 1) / Number(formData.multiplierDenominator)).toFixed(4))
      : 1;

  const calculatedTotalPrice = Number(
    (Number(formData.initialQuantity || 0) * Number(formData.unitCost || 0)).toFixed(2)
  );

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      const payload = {
        ...formData,
        code: editingItem ? formData.code : undefined,
        stockScope,
        multiplierNumerator: Number(formData.multiplierNumerator) || 1,
        multiplierDenominator: Number(formData.multiplierDenominator) || 1,
        initialQuantity: Number(formData.initialQuantity) || 0,
        unitCost: Number(formData.unitCost) || 0,
        reorderLevelQuantity: Number(formData.reorderLevelQuantity) || 0,
        reorderLevelTotalQuantity: (Number(formData.reorderLevelQuantity) || 0) * calculatedMultiplier,
        minimumStockQuantity: Number(formData.minimumStockQuantity) || 0,
        minimumStockTotalQuantity: (Number(formData.minimumStockQuantity) || 0) * calculatedMultiplier,
        maximumStockQuantity: Number(formData.maximumStockQuantity) || 0,
        maximumStockTotalQuantity: (Number(formData.maximumStockQuantity) || 0) * calculatedMultiplier,
        multiplier: calculatedMultiplier,
        defaultWarehouseId: formData.defaultWarehouseId || undefined,
        supplierId: formData.supplierId || undefined,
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

  const openDeleteModal = (item) => {
    setItemToDelete(item);
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      setSaving(true);
      setErrorMsg('');
      await inventoryService.deleteStockItem(itemToDelete._id);
      setSuccessMsg(`Stock item "${itemToDelete.name}" (${itemToDelete.code}) was deleted successfully.`);
      setDeleteModalOpen(false);
      setItemToDelete(null);
      fetchItems();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete stock item');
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
            {isMarketing ? (
              <Megaphone className="w-7 h-7 text-[#00ced1]" />
            ) : (
              <Boxes className="w-7 h-7 text-[#00ced1]" />
            )}
            <span>
              {isMarketing
                ? isAmharic
                  ? 'የማርኬቲንግ ዕቃዎች መዝገብ'
                  : 'Marketing Stock'
                : isAmharic
                ? 'የእቃዎች ዝርዝርና ካታሎግ'
                : 'Master Stock Catalog'}
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isMarketing
              ? isAmharic
                ? 'ለማርኬቲንግ ስራዎች የሚያገለግሉ የፕሮሞሽን፣ የኤግዚቢሽን እና የህትመት ዕቃዎች መመዝገቢያ። (ከማርኬቲንግ Product Snapshots ጋር በቀጥታ የተገናኘ)'
                : 'Register and manage promotional materials, event displays, brochures, and marketing-related stock (auto-synced to Marketing Product Snapshots).'
              : isAmharic
              ? 'ጥሬ ዕቃዎች፣ የህትመት ቪኒል ጥቅሎች፣ አክሬሊክ ሽቶች፣ ቀለሞች፣ የብረት ፕሮፋይሎች እና የዎርክሾፕ አቅርቦቶች።'
              : 'Raw materials, printing vinyl rolls, acrylic sheets, inks, profile metals, and workshop supplies.'}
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

          {canManageStock && (
            <button
              type="button"
              onClick={openCreateModal}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>
                {isMarketing
                  ? isAmharic
                    ? 'የማርኬቲንግ እቃ ጨምር'
                    : 'Add Marketing Stock'
                  : isAmharic
                  ? 'አዲስ እቃ ጨምር'
                  : 'Add Stock Item'}
              </span>
            </button>
          )}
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
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAmharic ? 'በእቃ ስም፣ ኮድ ወይም ባርኮድ ፈልግ...' : 'Search by item name, SKU code or barcode...'}
          className="w-full"
        />

        <div className="w-full sm:w-64">
          <SearchableSelect
            value={selectedCategory}
            onChange={(val) => setSelectedCategory(val)}
            placeholder={isAmharic ? 'ሁሉም ምድቦች (All Categories)' : 'All Categories'}
            searchPlaceholder={isAmharic ? 'ምድብ ፈልግ...' : 'Search categories...'}
            options={[
              { value: '', label: isAmharic ? 'ሁሉም ምድቦች (All Categories)' : 'All Categories' },
              ...activeCategories.map((cat) => ({ value: cat.value, label: cat.label }))
            ]}
          />
        </div>
      </div>

      {/* Items Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የዕቃዎች ዝርዝር በመጫን ላይ...' : 'Loading master stock items...'}
          </div>
        ) : totalItems === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ከፍለጋዎ ጋር የሚዛመድ ዕቃ አልተገኘም። አዲስ ለመመዝገብ "አዲስ እቃ ጨምር" የሚለውን ይጫኑ።'
              : 'No stock items found matching your criteria. Click "Add Stock Item" to create one.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold whitespace-nowrap">
                  <th className="pb-3 pl-1">{isAmharic ? 'የዕቃ ኮድና ስም' : 'Item Code & Name'}</th>
                  <th className="pb-3">{isAmharic ? 'ምድብ' : 'Category'}</th>
                  <th className="pb-3">{isAmharic ? 'መለኪያ' : 'Unit'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ብዛት' : 'Quantity'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'የአንዱ ዋጋ' : 'Standard Cost'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ጠቅላላ ዋጋ' : 'Total Valuation Cost'}</th>
                  <th className="pb-3 text-center">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                  <th className="pb-3">{isAmharic ? 'የተመዘገበበት ቀን' : 'Registered Date'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedItems.map((item) => {
                  const qtyOnHand = Number(item.totalQuantityOnHand ?? item.initialQuantity ?? 0);
                  const totalVal = Number(item.totalValuation ?? (qtyOnHand * Number(item.unitCost || 0)));
                  const regDate = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—';

                  return (
                    <tr key={item._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors whitespace-nowrap">
                      <td className="py-3.5 pl-1 font-medium text-slate-900 dark:text-slate-100">
                        <div className="flex items-center gap-2">
                          <div className="p-2 rounded-lg bg-[#00ced1]/10 text-[#00ced1] shrink-0">
                            <Boxes className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-mono text-[11px] text-[#00ced1] block font-bold">{item.code}</span>
                            <span className="font-semibold text-slate-900 dark:text-white">{item.name}</span>
                            {item.description && (
                              <span className="text-[10px] text-slate-400 block max-w-xs truncate">{item.description}</span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                          {item.category || 'General'}
                        </span>
                      </td>

                      <td className="py-3.5 text-slate-700 dark:text-slate-300 font-mono font-semibold">
                        {item.unit}
                      </td>

                      <td className="py-3.5 text-right font-mono font-bold">
                        <span className={qtyOnHand > 0 ? 'text-slate-900 dark:text-white font-extrabold text-sm' : 'text-slate-400'}>
                          {qtyOnHand.toLocaleString()} {item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                        ETB {Number(item.unitCost || 0).toLocaleString()}
                      </td>

                      <td className="py-3.5 text-right font-mono font-bold text-[#00ced1] text-sm">
                        ETB {totalVal.toLocaleString()}
                      </td>

                      <td className="py-3.5 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-mono ${
                            item.stockStatus === 'in_stock' || qtyOnHand > 0
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : item.stockStatus === 'low_stock'
                              ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                              : item.stockStatus === 'overstock'
                              ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}
                        >
                          {qtyOnHand > 0 ? 'in stock' : (item.stockStatus ? item.stockStatus.replace('_', ' ') : 'out of stock')}
                        </span>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                        {regDate}
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewItem(item)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEvidence(item)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Files & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>
                          {canManageStock && (
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                              title="Edit Item"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => openDeleteModal(item)}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40 hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
                              title="Delete Item (CAO/Executive)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && (
          <TablePagination
            totalItems={totalItems}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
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
                <span>
                  {editingItem
                    ? isAmharic
                      ? 'የዕቃ መረጃ አስተካክል'
                      : 'Edit Stock Item'
                    : isAmharic
                    ? 'አዲስ ዋና ዕቃ መዝግብ'
                    : 'Register New Master Stock Item'}
                </span>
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
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የዕቃ ስም *' : 'Item Name *'}
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleFormChange}
                    placeholder={isAmharic ? 'ምሳሌ፡ StarFlex 440g ባነር' : 'e.g. StarFlex 440g Frontlit Banner'}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የዕቃ ኮድ / SKU (በራሱ የሚፈጠር)' : 'Item Code / SKU (Auto-generated)'}
                  </label>
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    readOnly
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-[#0b1220] border border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 font-mono cursor-not-allowed focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'ምድብ *' : 'Category *'}
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    {activeCategories.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የዕቃ አይነት *' : 'Item Type *'}
                  </label>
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
                  <span>{isAmharic ? 'ድርብ መለኪያና የብዜት ስሌት (Multiplier)' : 'Dual Unit Conversion & Rational Multiplier'}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isAmharic
                    ? 'የግዥ ጥቅል መለኪያ ወደ ፍጆታ መለኪያ እንዴት እንደሚቀየር ይገልጻል (ምሳሌ፡ 1 roll = 50 meters)።'
                    : 'Defines how packaged purchase units translate to consumption base units (e.g., 1 roll = 50 meters, or 1 box = 100 screws).'}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isAmharic ? 'የጥቅል መለኪያ' : 'Package Unit'}
                    </label>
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
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isAmharic ? 'መሠረታዊ መለኪያ' : 'Base Unit'}
                    </label>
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
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isAmharic ? 'ተባዢ (Numerator)' : 'Numerator'}
                    </label>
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
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isAmharic ? 'አካፋይ (Denominator)' : 'Denominator'}
                    </label>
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
                  <span className="text-slate-500">{isAmharic ? 'ቀጥታ ልወጣ:' : 'Live Relationship:'}</span>
                  <span className="font-mono font-bold text-[#00ced1]">
                    1 {formData.unit} = {calculatedMultiplier} {formData.baseUnit}
                  </span>
                </div>
              </div>

              {/* Unit Price, Initial Quantity & Live Calculated Total Price Banner */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                    {isAmharic ? 'የመጀመሪያ ክምችትና ጠቅላላ ዋጋ ስሌት' : 'Initial Stock & Total Value Calculation'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {isAmharic ? 'ቀመር፡ የአንዱ ዋጋ × ብዛት = ጠቅላላ ዋጋ' : 'Formula: Unit Price × Quantity = Total Value'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isAmharic ? 'የአንዱ ዋጋ (ብር) *' : 'Unit Price / Cost (ETB) *'}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      name="unitCost"
                      required
                      value={formData.unitCost}
                      onChange={handleFormChange}
                      placeholder="0.00"
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                    />
                    <span className="text-[10px] text-slate-400 block mt-1">
                      {isAmharic ? 'በ' : 'Per'} {formData.unit} ({isAmharic ? 'ወይም' : 'or'} ETB {(Number(formData.unitCost || 0) / (calculatedMultiplier || 1)).toFixed(2)} / {formData.baseUnit})
                    </span>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isAmharic ? 'የመጀመሪያ ብዛት' : 'Initial Physical Quantity'}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      name="initialQuantity"
                      value={formData.initialQuantity}
                      onChange={handleFormChange}
                      placeholder="0"
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                    />
                    <span className="text-[10px] text-slate-400 block mt-1">
                      = {(Number(formData.initialQuantity || 0) * calculatedMultiplier).toFixed(2)} {formData.baseUnit}
                    </span>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isAmharic ? 'ጠቅላላ የተሰላ ዋጋ (ብር)' : 'Calculated Total Price (ETB)'}
                    </label>
                    <div className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-[#090e17] border border-[#00ced1]/40 flex items-center justify-between text-slate-900 dark:text-white font-mono font-bold">
                      <span className="text-slate-400 text-xs">{isAmharic ? 'ጠቅላላ:' : 'Total:'}</span>
                      <span className="text-sm text-[#00ced1]">
                        ETB {calculatedTotalPrice.toLocaleString()}
                      </span>
                    </div>
                    <span className="text-[10px] text-emerald-500 block mt-1 font-semibold">
                      {isAmharic ? '✓ በራሱ የሚሰላ' : '✓ Auto-computed dynamically'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Thresholds (Min, Reorder, Max) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'ዝቅተኛ የክምችት ገደብ' : 'Min Stock (Safety)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    name="minimumStockQuantity"
                    value={formData.minimumStockQuantity}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የማስጠንቀቂያ መጠን' : 'Reorder Alert Qty'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    name="reorderLevelQuantity"
                    value={formData.reorderLevelQuantity}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'ከፍተኛ የክምችት ገደብ' : 'Max Stock Level'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    name="maximumStockQuantity"
                    value={formData.maximumStockQuantity}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>

              {/* Warehouse & Supplier Associations & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'ዋና መጋዘን' : 'Default Warehouse'}
                  </label>
                  <select
                    name="defaultWarehouseId"
                    value={formData.defaultWarehouseId}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">{isAmharic ? 'መጋዘን አልተመረጠም' : 'No Default Warehouse'}</option>
                    {warehouses.map((w) => (
                      <option key={w._id} value={w._id}>
                        {w.name} ({w.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'ተመራጭ አቅራቢ' : 'Preferred Supplier'}
                  </label>
                  <select
                    name="supplierId"
                    value={formData.supplierId}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">{isAmharic ? 'አቅራቢ አልተመረጠም' : 'No Preferred Supplier'}</option>
                    {suppliers.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.code || s.phone || 'Supplier'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የክምችት ሁኔታ' : 'Stock Status'}
                  </label>
                  <select
                    name="stockStatus"
                    value={formData.stockStatus}
                    onChange={handleFormChange}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {STOCK_STATUS_LIST.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAmharic ? 'የዕቃ መግለጫ' : 'Item Description'}
                </label>
                <textarea
                  name="description"
                  rows={2}
                  value={formData.description}
                  onChange={handleFormChange}
                  placeholder={isAmharic ? 'የዕቃው ዝርዝር መግለጫ፣ ውፍረት፣ አምራች...' : 'Material specs, manufacturer, thickness, grain, usage instructions...'}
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
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold hover:opacity-95 shadow-md shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? isAmharic
                      ? 'በማስቀመጥ ላይ...'
                      : 'Saving...'
                    : editingItem
                    ? isAmharic
                      ? 'ለውጦችን አስቀምጥ'
                      : 'Save Changes'
                    : isAmharic
                    ? 'ዕቃውን መዝግብ'
                    : 'Register Stock Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal for CAO / Executives */}
      {deleteModalOpen && itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isAmharic ? 'ዋና ዕቃ ሰርዝ' : 'Delete Master Stock Item'}
                </h3>
                <span className="text-[11px] text-slate-400">
                  {isAmharic ? 'የCAO / የአመራር ውሳኔ' : 'Chief Administrative Officer / Executive Action'}
                </span>
              </div>
            </div>

            <p className="text-slate-600 dark:text-slate-300">
              {isAmharic ? 'ይህን ዕቃ በቋሚነት መሰረዝ እንደሚፈልጉ እርግጠኛ ነዎት? ' : 'Are you sure you want to permanently delete SKU '}
              <span className="font-mono font-bold text-rose-500">{itemToDelete.code}</span> —{' '}
              <span className="font-semibold text-slate-900 dark:text-white">"{itemToDelete.name}"</span>?
            </p>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[11px] space-y-1">
              <span className="font-bold block">
                {isAmharic ? '⚠️ የደህንነት መመሪያ:' : '⚠️ Safety Policy Enforced:'}
              </span>
              <span>
                {isAmharic
                  ? 'በማንኛውም መጋዘን ውስጥ ቀሪ ክምችት ያለው ዕቃ ከሆነ ስርዓቱ መሰረዙን አይፈቅድም።'
                  : 'Backend will reject deletion if there is active on-hand inventory across any warehouse.'}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteModalOpen(false);
                  setItemToDelete(null);
                }}
                disabled={saving}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {isAmharic ? 'ተመለስ' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold cursor-pointer transition-colors shadow-md shadow-rose-500/20 disabled:opacity-50"
              >
                {saving
                  ? isAmharic
                    ? 'በመሰረዝ ላይ...'
                    : 'Deleting...'
                  : isAmharic
                  ? 'መሰረዙን አረጋግጥ'
                  : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Universal Evidence & Notes Drawer */}
      <EvidenceDrawer
        isOpen={evidenceDrawer.isOpen}
        onClose={() => setEvidenceDrawer((prev) => ({ ...prev, isOpen: false }))}
        entityType={evidenceDrawer.entityType}
        entityId={evidenceDrawer.entityId}
        entityTitle={evidenceDrawer.entityTitle}
      />

      {/* Detail View Modal */}
      <DetailViewModal
        isOpen={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        icon={Boxes}
        title={viewItem?.name || 'Stock Item'}
        subtitle={`${viewItem?.code || 'ITEM'} • ${viewItem?.category || 'General'}`}
        badge={
          viewItem
            ? {
                label:
                  Number(viewItem.totalQuantityOnHand ?? viewItem.initialQuantity ?? 0) > 0
                    ? 'in stock'
                    : (viewItem.stockStatus || 'out of stock').replace('_', ' '),
                className:
                  Number(viewItem.totalQuantityOnHand ?? viewItem.initialQuantity ?? 0) > 0
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
              }
            : null
        }
        sections={
          viewItem
            ? (() => {
                const qtyOnHand = Number(viewItem.totalQuantityOnHand ?? viewItem.initialQuantity ?? 0);
                const totalVal = Number(viewItem.totalValuation ?? qtyOnHand * Number(viewItem.unitCost || 0));
                return [
                  {
                    title: isAmharic ? 'መሠረታዊ መረጃ' : 'Catalog Details',
                    fields: [
                      { label: isAmharic ? 'የዕቃ ኮድ' : 'Item Code', value: viewItem.code, mono: true },
                      { label: isAmharic ? 'የዕቃ ስም' : 'Item Name', value: viewItem.name, bold: true },
                      { label: isAmharic ? 'ምድብ' : 'Category', value: viewItem.category || 'General' },
                      { label: isAmharic ? 'የዕቃ አይነት' : 'Item Type', value: viewItem.itemType || '—' },
                      { label: isAmharic ? 'መግለጫ' : 'Description', value: viewItem.description || '—', span: 2 }
                    ]
                  },
                  {
                    title: isAmharic ? 'መለኪያና የክምችት መጠን' : 'Units & Stock Levels',
                    fields: [
                      { label: isAmharic ? 'ዋና መለኪያ' : 'Pack Unit', value: viewItem.unit, mono: true },
                      { label: isAmharic ? 'መሠረታዊ መለኪያ' : 'Base Unit', value: viewItem.baseUnit || viewItem.unit, mono: true },
                      {
                        label: isAmharic ? 'የመለኪያ ብዜት' : 'Multiplier',
                        value: `1 ${viewItem.unit} = ${viewItem.multiplier || 1} ${viewItem.baseUnit || viewItem.unit}`,
                        mono: true
                      },
                      { label: isAmharic ? 'በእጅ ያለ ብዛት' : 'Quantity On Hand', value: `${qtyOnHand.toLocaleString()} ${viewItem.unit}`, mono: true, bold: true },
                      { label: isAmharic ? 'የማስጠንቀቂያ ገደብ' : 'Reorder Level', value: `${viewItem.reorderLevelQuantity ?? viewItem.minReorderLevel ?? 0} ${viewItem.unit}`, mono: true },
                      { label: isAmharic ? 'መጋዘን' : 'Default Warehouse', value: viewItem.warehouseId?.name || '—' }
                    ]
                  },
                  {
                    title: isAmharic ? 'ዋጋና ታሪክ' : 'Valuation & Timestamps',
                    fields: [
                      { label: isAmharic ? 'የአንዱ ዋጋ' : 'Standard Unit Cost', value: `ETB ${Number(viewItem.unitCost || 0).toLocaleString()}`, mono: true, hidden: !canViewFinancials },
                      { label: isAmharic ? 'ጠቅላላ ዋጋ' : 'Total Valuation', value: `ETB ${totalVal.toLocaleString()}`, mono: true, bold: true, className: 'text-[#00ced1]', hidden: !canViewFinancials },
                      { label: isAmharic ? 'የተመዘገበበት ቀን' : 'Registered Date', value: viewItem.createdAt ? new Date(viewItem.createdAt).toLocaleString() : '—', mono: true },
                      { label: isAmharic ? 'መጨረሻ የተሻሻለበት' : 'Last Updated', value: viewItem.updatedAt ? new Date(viewItem.updatedAt).toLocaleString() : '—', mono: true }
                    ]
                  }
                ];
              })()
            : []
        }
      />
    </div>
  );
}
