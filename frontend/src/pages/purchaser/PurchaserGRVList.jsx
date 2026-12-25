import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Truck,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Warehouse,
  ShoppingBag,
  FileText,
  Paperclip,
  Eye
} from 'lucide-react';
import grvService from '../../services/grvService';
import procurementService from '../../services/procurementService';
import supplierCreditService from '../../services/supplierCreditService';
import inventoryService, {
  STOCK_CATEGORIES,
  ITEM_TYPES,
  UNIT_TYPES
} from '../../services/inventoryService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import SearchableSelect from '../../components/common/SearchableSelect';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

const getNextStockCode = (existingItems = [], otherRows = []) => {
  const year = new Date().getFullYear();
  const yearPattern = new RegExp(`^STK-${year}-(\\d+)$`, 'i');
  const genericPattern = /^STK-(?:\d{4}-)?(\d+)$/i;
  let maxSeq = 0;

  const inspect = (code) => {
    const str = String(code || '').trim();
    const m = str.match(yearPattern) || str.match(genericPattern);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  };

  existingItems.forEach((it) => inspect(it.code));
  otherRows.forEach((r) => {
    if (r?.isNewItem) inspect(r.itemCode);
  });

  return `STK-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
};

const createEmptyItemRow = () => ({
  isNewItem: false,
  stockItemId: '',
  itemCode: '',
  itemName: '',
  category: 'General Inventory',
  itemType: 'inventory',
  description: '',
  quantity: 1,
  receivedQuantity: 1,
  unit: 'roll',
  baseUnit: 'meter',
  multiplierNumerator: 1,
  multiplierDenominator: 1,
  multiplier: 1,
  reorderLevelQuantity: 0,
  minimumStockQuantity: 0,
  maximumStockQuantity: 0,
  unitCost: 0,
  reverseCalculateFromTotal: false,
  totalPriceInput: ''
});

export default function PurchaserGRVList() {
  const { user } = useAuth();
  const canApprove = hasAnyRole(user, MANAGEMENT_ROLES);
  const canCreateGRV = hasAnyRole(user, [ROLES.PURCHASING, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [grvs, setGrvs] = useState([]);
  const [viewGrv, setViewGrv] = useState(null);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'GoodsReceivedVoucher',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (grv) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'GoodsReceivedVoucher',
      entityId: grv._id,
      entityTitle: `GRV ${grv.grvCode} (${grv.supplierId?.name || 'Vendor'})`
    });
  };

  const [formData, setFormData] = useState({
    purchaseOrderId: '',
    purchaserGeneratedDate: new Date().toISOString().split('T')[0],
    supplierId: '',
    warehouseId: '',
    supplierInvoiceNumber: '',
    deliveryNoteNumber: '',
    stockType: 'consumable',
    includeVat: true,
    deliveredByName: user?.email || '',
    receivedByName: '',
    deliveryStatus: 'fully_delivered',
    paymentStatus: 'unpaid',
    paidAmount: '',
    paymentMethod: 'bank_transfer',
    paymentReference: '',
    notes: '',
    items: [createEmptyItemRow()]
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [grvRes, poRes, supRes, whRes, itemRes] = await Promise.allSettled([
        grvService.getGRVs(),
        procurementService.getPurchaseOrders(),
        supplierCreditService.getSuppliers(),
        inventoryService.getWarehouses(),
        inventoryService.getStockItems({ limit: 1000 })
      ]);

      if (grvRes.status === 'fulfilled') setGrvs(grvRes.value.data || []);
      if (poRes.status === 'fulfilled') setPurchaseOrders(poRes.value.data || []);
      if (supRes.status === 'fulfilled') setSuppliers(supRes.value.data || []);
      if (whRes.status === 'fulfilled') {
        const whs = whRes.value.data || [];
        setWarehouses(whs);
        if (whs.length > 0 && !formData.warehouseId) {
          setFormData((prev) => ({ ...prev, warehouseId: whs[0]._id }));
        }
      }
      if (itemRes.status === 'fulfilled') setStockItems(itemRes.value.data || []);
    } catch (err) {
      console.error('Error fetching GRVs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems: paginatedGrvs,
    totalItems: totalGrvs
  } = useSearchPagination(grvs, {
    searchExtractor: (g) =>
      [
        g.grvCode,
        g.supplierId?.name,
        g.purchaseOrderId?.purchaseOrderCode,
        g.supplierInvoiceNumber,
        g.deliveryNoteNumber,
        g.warehouseId?.name,
        g.status,
        ...(g.items || []).map((it) => it.itemName || it.stockItemId?.name || '')
      ].join(' ')
  });

  const handleSelectPO = (poId) => {
    const po = purchaseOrders.find((p) => p._id === poId);
    if (!po) return;

    setFormData((prev) => ({
      ...prev,
      purchaseOrderId: poId,
      supplierId: po.supplierId?._id || po.supplierId || prev.supplierId,
      warehouseId: po.warehouseId?._id || po.warehouseId || prev.warehouseId,
      items:
        po.items?.map((it) => ({
          stockItemId: it.stockItemId?._id || it.stockItemId,
          itemName: it.itemName || it.stockItemId?.name || 'Item',
          quantity: it.quantity,
          receivedQuantity: it.quantity,
          unit: it.unit || 'roll',
          unitCost: it.unitPrice || 100
        })) || prev.items
    }));
  };

  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, createEmptyItemRow()]
    }));
  };

  const handleRemoveItemRow = (idx) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx)
    }));
  };

  const handleItemChange = (idx, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      const current = { ...updated[idx], [field]: value };

      if (field === 'isNewItem') {
        const isNew = Boolean(value);
        current.isNewItem = isNew;
        if (isNew) {
          current.stockItemId = '';
          const otherRows = updated.filter((_, i) => i !== idx);
          current.itemCode = getNextStockCode(stockItems, otherRows);
          current.itemName = '';
          current.unit = current.unit || 'pcs';
          current.baseUnit = current.baseUnit || 'pcs';
        } else {
          current.itemCode = '';
          current.itemName = '';
        }
      } else if (field === 'stockItemId') {
        const found = stockItems.find((s) => s._id === value);
        if (found) {
          current.isNewItem = false;
          current.itemCode = found.code || '';
          current.itemName = found.name;
          current.category = found.category || 'General Inventory';
          current.itemType = found.itemType || 'inventory';
          current.description = found.description || '';
          current.unit = found.unit || 'roll';
          current.baseUnit = found.baseUnit || found.unit || 'pcs';
          current.multiplierNumerator = found.multiplierNumerator ?? 1;
          current.multiplierDenominator = found.multiplierDenominator ?? 1;
          current.multiplier = found.multiplier ?? 1;
          current.unitCost = found.unitCost || 0;
        }
      } else if (field === 'multiplierNumerator' || field === 'multiplierDenominator') {
        const num = Number(field === 'multiplierNumerator' ? value : current.multiplierNumerator) || 0;
        const den = Number(field === 'multiplierDenominator' ? value : current.multiplierDenominator) || 1;
        current.multiplier = den > 0 ? Number((num / den).toFixed(6)) : 1;
      } else if (field === 'reverseCalculateFromTotal') {
        const isRev = Boolean(value);
        current.reverseCalculateFromTotal = isRev;
        if (isRev) {
          const qty = Number(current.receivedQuantity) || 0;
          const uc = Number(current.unitCost) || 0;
          const mult = formData.includeVat ? 1.15 : 1;
          current.totalPriceInput = (qty * uc * mult).toFixed(2);
        }
      } else if (field === 'totalPriceInput' || (field === 'receivedQuantity' && current.reverseCalculateFromTotal)) {
        const qty = Number(field === 'receivedQuantity' ? value : current.receivedQuantity) || 0;
        const totalIn = Number(field === 'totalPriceInput' ? value : current.totalPriceInput) || 0;
        const subtotal = formData.includeVat ? totalIn / 1.15 : totalIn;
        current.unitCost = qty > 0 ? Number((subtotal / qty).toFixed(4)) : 0;
      }

      updated[idx] = current;
      return { ...prev, items: updated };
    });
  };

  const handleCreateGRV = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      if (!formData.supplierId || !formData.warehouseId || !formData.supplierInvoiceNumber) {
        setErrorMsg(
          isAmharic
            ? 'አቅራቢ፣ መጋዘን እና የአቅራቢ ደረሰኝ ቁጥር ያስፈልጋሉ'
            : 'Supplier, Warehouse, and Supplier Invoice Number are required'
        );
        setSaving(false);
        return;
      }

      for (const row of formData.items) {
        if (row.isNewItem && !String(row.itemName || '').trim()) {
          setErrorMsg(
            isAmharic ? 'እባክዎ ለአዲሱ ዕቃ ስም ያስገቡ' : 'Please enter an Item Name for each new item'
          );
          setSaving(false);
          return;
        }
        if (!row.isNewItem && !row.stockItemId) {
          setErrorMsg(
            isAmharic
              ? 'እባክዎ ከዝርዝሩ ዕቃ ይምረጡ ወይም "አዲስ ዕቃ" የሚለውን ይምረጡ'
              : 'Please select an existing catalog item or switch to "New Item"'
          );
          setSaving(false);
          return;
        }
      }

      await grvService.createGRVByPurchaser(formData);
      setSuccessMsg(
        'GRV generated successfully! Delivery handed over to Storekeeper for physical inspection.'
      );
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to generate GRV');
    } finally {
      setSaving(false);
    }
  };

  const handleApprovePartialGRV = async (grvId) => {
    try {
      setSaving(true);
      await grvService.approvePartiallyAcceptedGRV(grvId);
      setSuccessMsg('Partially accepted GRV approved!');
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to approve GRV');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Truck className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የገቢ እቃዎች ቫውቸር (Goods Received Voucher - GRV)' : 'Inbound Supplier GRV Receipts'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Receive vendor gate deliveries, register vendor invoice &amp; delivery notes, and hand over to Storekeeper.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          {canCreateGRV && (
            <button
              type="button"
              onClick={() => {
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{isAmharic ? 'አዲስ ገቢ ዕቃ ተቀበል (GRV)' : 'Receive Delivery (New GRV)'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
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

      {/* Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAmharic ? 'በGRV ኮድ፣ አቅራቢ፣ ደረሰኝ ወይም እቃ ፈልግ...' : 'Search by GRV code, supplier, invoice, PO, or item...'}
        />
      </div>

      {/* GRV Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'ገቢ ዕቃዎች በመጫን ላይ...' : 'Loading incoming shipments...'}
          </div>
        ) : totalGrvs === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም ገቢ ዕቃ ሰነድ (GRV) አልተገኘም። አቅራቢ ሲደርስ "አዲስ ገቢ ዕቃ ተቀበል (GRV)" የሚለውን ይጫኑ።'
              : 'No Goods Received Vouchers found. Click "Receive Delivery (New GRV)" when a supplier arrives.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold whitespace-nowrap">
                  <th className="pb-3 pl-1">{isAmharic ? 'የGRV ኮድ' : 'GRV Code'}</th>
                  <th className="pb-3">{isAmharic ? 'አቅራቢና PO' : 'Supplier & PO'}</th>
                  <th className="pb-3">{isAmharic ? 'ደረሰኞች' : 'Invoices'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘን' : 'Warehouse'}</th>
                  <th className="pb-3">{isAmharic ? 'ዕቃ / ብዛት / መለኪያ' : 'Item / Qty & Unit'}</th>
                  {canViewFinancials && (
                    <>
                      <th className="pb-3 text-right">{isAmharic ? 'የአንዱ ዋጋ' : 'Unit Price'}</th>
                      <th className="pb-3 text-right">{isAmharic ? 'ጠቅላላ ዋጋ' : 'Total Price'}</th>
                    </>
                  )}
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ሁኔታና ተግባር' : 'Acceptance & Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedGrvs.map((g) => {
                  return (
                    <tr key={g._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                        {g.grvCode}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {new Date(g.receivedDate || g.createdAt).toLocaleDateString()}
                        </span>
                        {g.paymentStatus && (
                          <span
                            className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                              g.paymentStatus === 'paid'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : g.paymentStatus === 'partially_paid'
                                ? 'bg-amber-500/15 text-amber-500'
                                : 'bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            {g.paymentStatus === 'partially_paid'
                              ? isAmharic
                                ? 'በከፊል የተከፈለ'
                                : 'Partial'
                              : g.paymentStatus === 'paid'
                              ? isAmharic
                                ? 'የተከፈለ'
                                : 'Paid'
                              : isAmharic
                              ? 'ያልተከፈለ (ብድር)'
                              : 'Unpaid'}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {g.supplierId?.name || 'Vendor'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          PO: {g.purchaseOrderId?.purchaseOrderCode || 'Direct Procurement'}
                        </div>
                      </td>

                      <td className="py-3.5 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                        <div>Inv: {g.supplierInvoiceNumber}</div>
                        <div className="text-slate-400">Note: {g.deliveryNoteNumber || 'N/A'}</div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-400 font-medium">
                        {g.warehouseId?.name || 'Store'}
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300 align-top">
                        <div className="space-y-1">
                          {g.items?.map((it, idx) => {
                            const qty = it.receivedQuantity ?? it.quantity ?? 0;
                            const unit = it.unit || it.stockItemId?.unit || '';
                            const baseUnit = it.baseUnit || it.stockItemId?.baseUnit || '';
                            const baseTotal = it.receivedTotalQuantity ?? 0;
                            return (
                              <div key={idx} className="text-[11px] flex items-center gap-1.5 whitespace-nowrap">
                                <span className="font-semibold text-slate-800 dark:text-slate-100">
                                  {it.itemName || it.stockItemId?.name || 'Item'}:
                                </span>
                                <span className="font-mono text-[#00ced1] font-bold">
                                  {Number(qty).toLocaleString()} {unit}
                                </span>
                                {baseTotal > 0 && baseUnit && baseUnit !== unit && (
                                  <span className="font-mono text-[10px] text-slate-400">
                                    ({Number(baseTotal).toLocaleString()} {baseUnit})
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      {canViewFinancials && (
                        <>
                          <td className="py-3.5 text-right font-mono align-top whitespace-nowrap">
                            <div className="space-y-1">
                              {g.items?.map((it, idx) => (
                                <div key={idx} className="text-[11px] text-slate-700 dark:text-slate-300">
                                  ETB {Number(it.unitCost || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                  {it.unit ? <span className="text-[10px] text-slate-400">/{it.unit}</span> : null}
                                </div>
                              ))}
                            </div>
                          </td>

                          <td className="py-3.5 text-right font-mono align-top whitespace-nowrap">
                            <div className="space-y-1">
                              {g.items?.map((it, idx) => (
                                <div key={idx} className="text-[11px] text-slate-600 dark:text-slate-300">
                                  ETB {Number(it.totalCost || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                </div>
                              ))}
                              {(g.items?.length > 1 || Number(g.totalAmount || 0) > 0) && (
                                <div className="pt-1 mt-1 border-t border-slate-200 dark:border-slate-700/80 text-xs font-extrabold text-[#00ced1]">
                                  ETB {Number(g.totalAmount || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                  {g.includeVat && (
                                    <span className="block text-[9px] font-normal text-slate-400">incl. VAT</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </>
                      )}

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setViewGrv(g)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEvidence(g)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Evidence & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>
                          {g.status === 'partially_accepted' && canApprove && (
                            <button
                              type="button"
                              onClick={() => handleApprovePartialGRV(g._id)}
                              disabled={saving}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] cursor-pointer"
                            >
                              {isAmharic ? 'አጽድቅ' : 'Approve'}
                            </button>
                          )}
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                              ['accepted', 'fully_accepted'].includes(g.status)
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : g.status === 'partially_accepted'
                                ? 'bg-sky-500/15 text-sky-400'
                                : g.status === 'pending_store_acceptance'
                                ? 'bg-amber-500/15 text-amber-500'
                                : ['rejected', 'cancelled'].includes(g.status)
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-slate-500/15 text-slate-400'
                            }`}
                          >
                            {g.status?.replace(/_/g, ' ')}
                          </span>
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
            totalItems={totalGrvs}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      {/* Modal: New GRV */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#00ced1]" />
                <span>Receive Supplier Delivery (New GRV)</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGRV} className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Optional pull from open PO */}
              {purchaseOrders.length > 0 && (
                <div className="p-3 rounded-xl bg-[#00ced1]/5 border border-[#00ced1]/20">
                  <label className="block font-bold text-[#00ced1] mb-1">Prefill From Purchase Order (Optional)</label>
                  <select
                    value={formData.purchaseOrderId}
                    onChange={(e) => handleSelectPO(e.target.value)}
                    className="w-full p-2 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Direct Supplier Delivery (No linked PO)</option>
                    {purchaseOrders.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.purchaseOrderCode} - {p.supplierId?.name} (ETB {Number(p.totalAmount || 0).toLocaleString()})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold mb-1">{isAmharic ? 'ቀን *' : 'Date *'}</label>
                  <input
                    type="date"
                    required
                    value={formData.purchaserGeneratedDate}
                    onChange={(e) => setFormData({ ...formData, purchaserGeneratedDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{isAmharic ? 'አቅራቢ *' : "Supplier's Name *"}</label>
                  <select
                    required
                    value={formData.supplierId}
                    onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">{isAmharic ? 'አቅራቢ ይምረጡ...' : 'Select Supplier...'}</option>
                    {suppliers.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">{isAmharic ? 'መጋዘን *' : 'Destination Warehouse *'}</label>
                  <select
                    required
                    value={formData.warehouseId}
                    onChange={(e) => setFormData({ ...formData, warehouseId: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {warehouses.map((w) => (
                      <option key={w._id} value={w._id}>
                        {w.name} ({w.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">{isAmharic ? 'የደረሰኝ ቁጥር *' : 'Invoice Number *'}</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. INV-2026-9901"
                    value={formData.supplierInvoiceNumber}
                    onChange={(e) => setFormData({ ...formData, supplierInvoiceNumber: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{isAmharic ? 'የማስረከቢያ ቁጥር' : 'Delivery Note Number'}</label>
                  <input
                    type="text"
                    placeholder="e.g. DN-8812"
                    value={formData.deliveryNoteNumber}
                    onChange={(e) => setFormData({ ...formData, deliveryNoteNumber: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{isAmharic ? 'የዕቃ አይነት (Stock Type) *' : 'Stock Type *'}</label>
                  <select
                    required
                    value={formData.stockType}
                    onChange={(e) => setFormData({ ...formData, stockType: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* VAT Toggle */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.includeVat)}
                    onChange={(e) => {
                      const nextVat = e.target.checked;
                      setFormData((prev) => ({
                        ...prev,
                        includeVat: nextVat,
                        items: prev.items.map((it) => {
                          if (!it.reverseCalculateFromTotal) return it;
                          const qty = Number(it.receivedQuantity) || 0;
                          const totalIn = Number(it.totalPriceInput) || 0;
                          const sub = nextVat ? totalIn / 1.15 : totalIn;
                          return { ...it, unitCost: qty > 0 ? Number((sub / qty).toFixed(4)) : 0 };
                        })
                      }));
                    }}
                    className="w-4 h-4 rounded accent-[#00ced1]"
                  />
                  <span>{isAmharic ? '15% VAT በጠቅላላ ዋጋ ውስጥ ይካተት' : 'Include 15% VAT in total'}</span>
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  {formData.includeVat ? 'VAT: 15% Active' : 'VAT: 0% (Exempt / Off)'}
                </span>
              </div>

              {/* Items Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Delivered Items</span>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-xs text-[#00ced1] hover:underline font-bold"
                  >
                    + Add Item
                  </button>
                </div>

                {formData.items.map((row, idx) => {
                  const qty = Number(row.receivedQuantity || 0);
                  const isReverse = Boolean(row.reverseCalculateFromTotal);
                  const rowTotalCost = isReverse
                    ? Number(row.totalPriceInput || 0)
                    : qty * Number(row.unitCost || 0) * (formData.includeVat ? 1.15 : 1);
                  const rowSubtotal = formData.includeVat ? rowTotalCost / 1.15 : rowTotalCost;
                  const rowVatAmount = rowTotalCost - rowSubtotal;
                  const rowBaseQty = qty * Number(row.multiplier || 1);
                  const codeConflict =
                    row.isNewItem &&
                    row.itemCode &&
                    stockItems.some(
                      (s) => String(s.code || '').trim().toLowerCase() === String(row.itemCode).trim().toLowerCase()
                    );

                  return (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      {/* Mode Switch: Existing Catalog Item vs New Item Registration */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex rounded-xl p-0.5 bg-slate-200/70 dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => handleItemChange(idx, 'isNewItem', false)}
                            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              !row.isNewItem
                                ? 'bg-white dark:bg-[#1a2842] text-[#00ced1] shadow-sm'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            {isAmharic ? 'ያለ ዕቃ ምረጥ' : 'Existing Catalog Item'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleItemChange(idx, 'isNewItem', true)}
                            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              row.isNewItem
                                ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            {isAmharic ? '+ አዲስ ዕቃ መዝግብ' : '+ New Item (Register to Stock)'}
                          </button>
                        </div>

                        {formData.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            className="text-rose-400 hover:text-rose-300 cursor-pointer p-1"
                            title={isAmharic ? 'አስወግድ' : 'Remove item'}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {!row.isNewItem ? (
                        <div>
                          <SearchableSelect
                            value={row.stockItemId}
                            onChange={(val) => handleItemChange(idx, 'stockItemId', val)}
                            placeholder={isAmharic ? 'ከመጋዘን ዝርዝር ዕቃ ይምረጡ...' : 'Select Catalog Item...'}
                            searchPlaceholder={isAmharic ? 'በስም ወይም ኮድ ፈልግ...' : 'Search item by name or code...'}
                            options={stockItems.map((it) => ({
                              value: it._id,
                              label: `${it.name} (${it.code})`,
                              sublabel: `${it.unit} [1 ${it.unit} = ${it.multiplier || 1} ${it.baseUnit || it.unit}]`,
                              searchText: `${it.name} ${it.code} ${it.category || ''}`
                            }))}
                          />
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-white/80 dark:bg-[#0e1626]/80 border border-[#00ced1]/30 space-y-3">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-[#00ced1]">
                              {isAmharic
                                ? 'አዲስ የዕቃ መረጃ (ስቶር ሲቀበል በቀጥታ ወደ መጋዘን ይመዘገባል)'
                                : 'New Stock Item Registration (Auto-registers to Stock Catalog upon Storekeeper acceptance)'}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'የዕቃ ኮድ (በራሱ የሚፈጠር)' : 'Item Code (Auto-generated)'}
                              </label>
                              <input
                                type="text"
                                readOnly
                                value={row.itemCode}
                                className={`w-full p-1.5 rounded-lg bg-slate-100 dark:bg-[#0b1220] border font-mono text-xs cursor-not-allowed focus:outline-none ${
                                  codeConflict
                                    ? 'border-amber-500 text-amber-500'
                                    : 'border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400'
                                }`}
                              />
                              <span className="text-[10px] text-slate-400 block mt-0.5">
                                {codeConflict
                                  ? isAmharic
                                    ? 'ኮዱ አስቀድሞ አለ — ሲላክ በራስ-ሰር ይቀጥላል'
                                    : 'Code exists — backend will auto-assign next'
                                  : isAmharic
                                  ? 'ካለው ተከታይ ኮድ የቀጠለ'
                                  : 'Auto-generated from catalog'}
                              </span>
                            </div>

                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'የዕቃው ስም *' : 'Item Name *'}
                              </label>
                              <input
                                type="text"
                                required
                                placeholder={isAmharic ? 'ለምሳሌ፦ Eco-Solvent Ink Cyan 1L' : 'e.g. Eco-Solvent Ink Cyan 1L'}
                                value={row.itemName}
                                onChange={(e) => handleItemChange(idx, 'itemName', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'ምድብ' : 'Category'}
                              </label>
                              <select
                                value={row.category}
                                onChange={(e) => handleItemChange(idx, 'category', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                              >
                                {STOCK_CATEGORIES.map((c) => (
                                  <option key={c.value} value={c.value}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'የዕቃ አይነት' : 'Item Type'}
                              </label>
                              <select
                                value={row.itemType}
                                onChange={(e) => handleItemChange(idx, 'itemType', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                              >
                                {ITEM_TYPES.map((t) => (
                                  <option key={t.value} value={t.value}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'መግለጫ' : 'Description'}
                              </label>
                              <input
                                type="text"
                                placeholder={isAmharic ? 'ተጨማሪ መግለጫ...' : 'Specs / details...'}
                                value={row.description}
                                onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'የጥቅል መለኪያ (Package Unit)' : 'Package Unit'}
                              </label>
                              <select
                                value={row.unit}
                                onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                              >
                                {UNIT_TYPES.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'መሠረታዊ መለኪያ (Base Unit)' : 'Base Unit'}
                              </label>
                              <select
                                value={row.baseUnit}
                                onChange={(e) => handleItemChange(idx, 'baseUnit', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                              >
                                {UNIT_TYPES.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'ብዜት (Num / Den)' : 'Multiplier (Num / Den)'}
                              </label>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  step="any"
                                  min="0.0001"
                                  value={row.multiplierNumerator}
                                  onChange={(e) => handleItemChange(idx, 'multiplierNumerator', e.target.value)}
                                  className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono text-right"
                                  title="Multiplier Numerator"
                                />
                                <span className="text-slate-400 font-bold">/</span>
                                <input
                                  type="number"
                                  step="any"
                                  min="0.0001"
                                  value={row.multiplierDenominator}
                                  onChange={(e) => handleItemChange(idx, 'multiplierDenominator', e.target.value)}
                                  className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono text-right"
                                  title="Multiplier Denominator"
                                />
                              </div>
                              <span className="text-[10px] text-[#00ced1] font-mono block mt-0.5">
                                1 {row.unit} = {Number(row.multiplier || 1)} {row.baseUnit}
                              </span>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'ዝቅተኛ ክምችት (Safety)' : 'Min / Safety Stock'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={row.minimumStockQuantity}
                                onChange={(e) => handleItemChange(idx, 'minimumStockQuantity', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono text-right"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'የማስጠንቀቂያ ደረጃ (Reorder)' : 'Reorder Alert Level'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={row.reorderLevelQuantity}
                                onChange={(e) => handleItemChange(idx, 'reorderLevelQuantity', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono text-right"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                                {isAmharic ? 'ከፍተኛ ክምችት (Max)' : 'Max Level'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={row.maximumStockQuantity}
                                onChange={(e) => handleItemChange(idx, 'maximumStockQuantity', e.target.value)}
                                className="w-full p-1.5 rounded-lg bg-white dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono text-right"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <label className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={isReverse}
                            onChange={(e) => handleItemChange(idx, 'reverseCalculateFromTotal', e.target.checked)}
                            className="w-3.5 h-3.5 rounded accent-[#00ced1]"
                          />
                          <span>
                            {isAmharic
                              ? 'ከጠቅላላ ዋጋ የአንድ ዋጋ አስላ (Reverse Calculation)'
                              : 'Calculate unit price from total (reverse calculation)'}
                          </span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            {isAmharic ? 'የገባ ብዛት (ጥቅል) *' : 'Delivered Qty (Pack) *'}
                          </label>
                          <input
                            type="number"
                            min="0.0001"
                            step="any"
                            required
                            value={row.receivedQuantity}
                            onChange={(e) => handleItemChange(idx, 'receivedQuantity', e.target.value)}
                            className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            {isAmharic ? 'ብዜት (Multiplier)' : 'Base Multiplier'}
                          </label>
                          <input
                            type="number"
                            min="0.0001"
                            step="any"
                            value={row.multiplier ?? 1}
                            onChange={(e) => handleItemChange(idx, 'multiplier', e.target.value)}
                            className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                            title="Multiplier translating package to consumption base units"
                          />
                          <span className="text-[10px] text-slate-400 block mt-0.5 font-mono">
                            Total: {rowBaseQty.toFixed(2)} {row.baseUnit || 'base'}
                          </span>
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            {isAmharic ? 'የአንድ ዋጋ (ETB) *' : 'Unit Price (ETB) *'}
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            readOnly={isReverse}
                            value={row.unitCost}
                            onChange={(e) => handleItemChange(idx, 'unitCost', e.target.value)}
                            className={`w-full p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-right ${
                              isReverse
                                ? 'bg-slate-100 dark:bg-[#0e1626]/60 text-slate-400 cursor-not-allowed'
                                : 'bg-white dark:bg-[#0e1626]'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            {isAmharic ? 'VAT (15%)' : 'VAT Amount (15%)'}
                          </label>
                          <div className="w-full p-1.5 rounded-lg bg-slate-100 dark:bg-[#0e1626]/70 border border-slate-200 dark:border-slate-700 font-mono text-right text-amber-500 font-semibold">
                            ETB {rowVatAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            {isAmharic ? 'ጠቅላላ ዋጋ (ETB) *' : 'Total Price (ETB) *'}
                          </label>
                          {isReverse ? (
                            <input
                              type="number"
                              min="0"
                              step="any"
                              required
                              placeholder="Enter total price"
                              value={row.totalPriceInput}
                              onChange={(e) => handleItemChange(idx, 'totalPriceInput', e.target.value)}
                              className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-[#00ced1]/50 font-mono text-right font-bold text-[#00ced1]"
                            />
                          ) : (
                            <div className="w-full p-1.5 rounded-lg bg-slate-100 dark:bg-[#0e1626]/70 border border-slate-200 dark:border-slate-700 font-mono text-right font-bold text-[#00ced1]">
                              ETB {rowTotalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Totals Summary & Purchaser Handover Fields */}
              {(() => {
                const grandTotal = formData.items.reduce((sum, it) => {
                  const q = Number(it.receivedQuantity || 0);
                  const t = it.reverseCalculateFromTotal
                    ? Number(it.totalPriceInput || 0)
                    : q * Number(it.unitCost || 0) * (formData.includeVat ? 1.15 : 1);
                  return sum + t;
                }, 0);
                const grandSubtotal = formData.includeVat ? grandTotal / 1.15 : grandTotal;
                const grandVat = grandTotal - grandSubtotal;
                return (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700">
                        <span className="block text-[10px] uppercase font-bold text-slate-400">
                          {isAmharic ? 'ንዑስ ድምር (ከVAT በፊት)' : 'Subtotal (Pre-VAT)'}
                        </span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                          ETB {grandSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700">
                        <span className="block text-[10px] uppercase font-bold text-slate-400">
                          {isAmharic ? 'VAT መጠን (15%)' : 'VAT Amount (15%)'}
                        </span>
                        <span className="font-mono font-bold text-amber-500">
                          ETB {grandVat.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-[#00ced1]/30">
                        <span className="block text-[10px] uppercase font-bold text-[#00ced1]">
                          {isAmharic ? 'ጠቅላላ የተሰላ ወጪ' : 'Total Cost (Calculated)'}
                        </span>
                        <span className="font-mono font-black text-sm text-[#00ced1]">
                          ETB {grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold mb-1">
                          {isAmharic ? 'ያስረከበው (ገዢ) *' : 'Delivered By * (Purchaser)'}
                        </label>
                        <input
                          type="text"
                          required
                          placeholder={isAmharic ? 'የገዢ ስም ያስገቡ' : 'Enter purchaser name'}
                          value={formData.deliveredByName}
                          onChange={(e) => setFormData({ ...formData, deliveredByName: e.target.value })}
                          className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold mb-1">
                          {isAmharic ? 'የተረከበው (አማራጭ)' : 'Received By (Purchaser Only - optional)'}
                        </label>
                        <input
                          type="text"
                          placeholder={isAmharic ? 'አማራጭ' : 'Purchaser Only (optional)'}
                          value={formData.receivedByName}
                          onChange={(e) => setFormData({ ...formData, receivedByName: e.target.value })}
                          className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                        />
                      </div>
                    </div>

                    {/* Payment Status & Partial Payment Fields */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block font-semibold mb-1">
                            {isAmharic ? 'የክፍያ ሁኔታ *' : 'Payment Status *'}
                          </label>
                          <select
                            value={formData.paymentStatus}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                paymentStatus: e.target.value,
                                paidAmount: e.target.value === 'partially_paid' ? formData.paidAmount : ''
                              })
                            }
                            className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-semibold"
                          >
                            <option value="unpaid">{isAmharic ? 'ያልተከፈለ (ብድር)' : 'Unpaid (Full Credit)'}</option>
                            <option value="partially_paid">{isAmharic ? 'በከፊል የተከፈለ' : 'Partially Paid'}</option>
                            <option value="paid">{isAmharic ? 'ሙሉ በሙሉ የተከፈለ' : 'Paid (Settled)'}</option>
                          </select>
                        </div>

                        {formData.paymentStatus === 'partially_paid' && (
                          <>
                            <div>
                              <label className="block font-semibold mb-1 text-amber-500">
                                {isAmharic ? 'የተከፈለ መጠን (ETB) *' : 'Paid Amount (ETB) *'}
                              </label>
                              <input
                                type="number"
                                min="0.01"
                                max={grandTotal > 0 ? grandTotal - 0.01 : undefined}
                                step="any"
                                required
                                placeholder="0.00"
                                value={formData.paidAmount}
                                onChange={(e) => setFormData({ ...formData, paidAmount: e.target.value })}
                                className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-amber-500/40 font-mono font-bold text-amber-500"
                              />
                            </div>
                            <div className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-rose-500/30">
                              <span className="block text-[10px] uppercase font-bold text-rose-400">
                                {isAmharic ? 'ቀሪ ዕዳ (ብድር)' : 'Remaining Credit Balance'}
                              </span>
                              <span className="font-mono font-black text-sm text-rose-400">
                                ETB{' '}
                                {Math.max(0, grandTotal - Number(formData.paidAmount || 0)).toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2
                                })}
                              </span>
                            </div>
                          </>
                        )}
                      </div>

                      {formData.paymentStatus !== 'unpaid' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold mb-1">
                              {isAmharic ? 'የክፍያ ዘዴ' : 'Payment Method'}
                            </label>
                            <select
                              value={formData.paymentMethod}
                              onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                              className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                            >
                              <option value="bank_transfer">Bank Transfer / Telebirr</option>
                              <option value="cash">Cash Payment</option>
                              <option value="cheque">Cheque</option>
                              <option value="mobile_money">Mobile Money</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-semibold mb-1">
                              {isAmharic ? 'የክፍያ ማጣቀሻ ቁጥር' : 'Payment Reference #'}
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. FT2604... or Receipt #"
                              value={formData.paymentReference}
                              onChange={(e) => setFormData({ ...formData, paymentReference: e.target.value })}
                              className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Registering Delivery...' : 'Create GRV & Forward to Store'}
                </button>
              </div>
            </form>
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
        isOpen={Boolean(viewGrv)}
        onClose={() => setViewGrv(null)}
        icon={Truck}
        title={viewGrv?.grvCode || 'Goods Received Voucher'}
        subtitle={
          viewGrv
            ? `${viewGrv.supplierId?.name || 'Vendor'} • ${new Date(viewGrv.receivedDate || viewGrv.createdAt).toLocaleString()}`
            : ''
        }
        badge={
          viewGrv
            ? {
                label: viewGrv.status?.replace('_', ' '),
                className:
                  viewGrv.status === 'accepted'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-amber-500/15 text-amber-500'
              }
            : null
        }
        sections={
          viewGrv
            ? [
                {
                  title: isAmharic ? 'የገቢ ዕቃ ሰነድ መረጃ' : 'GRV & Delivery Information',
                  fields: [
                    { label: isAmharic ? 'የGRV ኮድ' : 'GRV Code', value: viewGrv.grvCode, mono: true },
                    { label: isAmharic ? 'አቅራቢ' : 'Supplier', value: viewGrv.supplierId?.name || 'Vendor', bold: true },
                    { label: isAmharic ? 'የግዥ ትዕዛዝ (PO)' : 'Purchase Order', value: viewGrv.purchaseOrderId?.purchaseOrderCode || 'Direct Procurement', mono: true },
                    { label: isAmharic ? 'የአቅራቢ ደረሰኝ' : 'Supplier Invoice #', value: viewGrv.supplierInvoiceNumber || 'N/A', mono: true },
                    { label: isAmharic ? 'የማድረሻ ማስታወሻ' : 'Delivery Note #', value: viewGrv.deliveryNoteNumber || 'N/A', mono: true },
                    { label: isAmharic ? 'መድረሻ መጋዘን' : 'Warehouse', value: viewGrv.warehouseId?.name || 'Store' },
                    { label: isAmharic ? 'የተቀበለው ቀን' : 'Received Date', value: new Date(viewGrv.receivedDate || viewGrv.createdAt).toLocaleString(), mono: true },
                    { label: isAmharic ? 'የመጋዘን ቁጥር' : 'Store GRV #', value: viewGrv.storeGrvNumber || 'Pending Store Acceptance', mono: true },
                    { label: isAmharic ? 'የክፍያ ሁኔታ' : 'Payment Status', value: viewGrv.paymentStatus?.replace('_', ' ') || 'unpaid', bold: true, hidden: !canViewFinancials },
                    { label: isAmharic ? 'ጠቅላላ መጠን' : 'Total Amount', value: `ETB ${Number(viewGrv.totalAmount || 0).toLocaleString()}`, mono: true, hidden: !canViewFinancials },
                    { label: isAmharic ? 'የተከፈለ መጠን' : 'Paid Amount', value: `ETB ${Number(viewGrv.paidAmount || 0).toLocaleString()}`, mono: true, className: 'text-emerald-400', hidden: !canViewFinancials },
                    { label: isAmharic ? 'ቀሪ ዕዳ' : 'Remaining Balance', value: `ETB ${Number(viewGrv.remainingAmount ?? ((viewGrv.totalAmount || 0) - (viewGrv.paidAmount || 0))).toLocaleString()}`, mono: true, className: 'text-amber-500', hidden: !canViewFinancials }
                  ]
                },
                {
                  title: isAmharic ? 'የገቡ ዕቃዎች' : 'Delivered Items',
                  type: 'table',
                  columns: [
                    { key: 'name', label: isAmharic ? 'ዕቃ' : 'Item' },
                    { key: 'qty', label: isAmharic ? 'ብዛት' : 'Received Qty', align: 'right', mono: true, bold: true },
                    ...(canViewFinancials
                      ? [
                          { key: 'unitCost', label: isAmharic ? 'የአንዱ ዋጋ' : 'Unit Cost', align: 'right', mono: true },
                          { key: 'totalCost', label: isAmharic ? 'ጠቅላላ' : 'Total', align: 'right', mono: true, bold: true }
                        ]
                      : []),
                    { key: 'notes', label: isAmharic ? 'መግለጫ' : 'Specs / Notes' }
                  ],
                  rows: (viewGrv.items || []).map((it) => {
                    const qty = it.receivedQuantity ?? it.quantity ?? 0;
                    const cost = it.unitCost ?? 0;
                    return {
                      name: it.itemName || it.stockItemId?.name || 'Item',
                      qty: `${qty} ${it.unit || ''}`,
                      unitCost: `ETB ${Number(cost).toFixed(2)}`,
                      totalCost: `ETB ${Number(it.totalCost || qty * cost).toLocaleString()}`,
                      notes: it.description || it.notes || '—'
                    };
                  })
                },
                {
                  title: isAmharic ? 'ማስታወሻ' : 'Notes',
                  fields: [
                    { label: isAmharic ? 'ማስታወሻ' : 'Delivery Notes', value: viewGrv.notes || viewGrv.remarks || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />
    </div>
  );
}
