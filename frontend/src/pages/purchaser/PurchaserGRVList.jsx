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
  Paperclip
} from 'lucide-react';
import grvService from '../../services/grvService';
import procurementService from '../../services/procurementService';
import supplierCreditService from '../../services/supplierCreditService';
import inventoryService from '../../services/inventoryService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

export default function PurchaserGRVList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [grvs, setGrvs] = useState([]);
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
    supplierId: '',
    warehouseId: '',
    supplierInvoiceNumber: '',
    deliveryNoteNumber: '',
    deliveryStatus: 'fully_delivered',
    notes: '',
    items: [
      {
        stockItemId: '',
        itemName: '',
        quantity: 1,
        receivedQuantity: 1,
        unit: 'roll',
        unitCost: 100
      }
    ]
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
      items: [
        ...prev.items,
        { stockItemId: '', itemName: '', quantity: 1, receivedQuantity: 1, unit: 'roll', unitCost: 100 }
      ]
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
      updated[idx] = { ...updated[idx], [field]: value };
      if (field === 'stockItemId') {
        const found = stockItems.find((s) => s._id === value);
        if (found) {
          updated[idx].itemName = found.name;
          updated[idx].unit = found.unit || 'roll';
          updated[idx].unitCost = found.unitCost || 0;
        }
      }
      return { ...prev, items: updated };
    });
  };

  const handleCreateGRV = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      if (!formData.supplierId || !formData.warehouseId || !formData.supplierInvoiceNumber) {
        setErrorMsg('Supplier, Warehouse, and Supplier Invoice Number are required');
        setSaving(false);
        return;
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

      {/* GRV Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'ገቢ ዕቃዎች በመጫን ላይ...' : 'Loading incoming shipments...'}
          </div>
        ) : grvs.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም ገቢ ዕቃ ሰነድ (GRV) አልተገኘም። አቅራቢ ሲደርስ "አዲስ ገቢ ዕቃ ተቀበል (GRV)" የሚለውን ይጫኑ።'
              : 'No Goods Received Vouchers found. Click "Receive Delivery (New GRV)" when a supplier arrives.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የGRV ኮድ' : 'GRV Code'}</th>
                  <th className="pb-3">{isAmharic ? 'አቅራቢና PO' : 'Supplier & PO'}</th>
                  <th className="pb-3">{isAmharic ? 'ደረሰኞች' : 'Invoices'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘን' : 'Warehouse'}</th>
                  <th className="pb-3">{isAmharic ? 'የገቡ ዕቃዎች' : 'Delivered Items'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'የመጋዘን ኃላፊ ማረጋገጫ' : 'Storekeeper Acceptance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {grvs.map((g) => {
                  const isAccepted = g.status === 'accepted';

                  return (
                    <tr key={g._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                        {g.grvCode}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {new Date(g.receivedDate || g.createdAt).toLocaleDateString()}
                        </span>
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

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {g.items?.map((it, idx) => (
                          <div key={idx} className="text-[11px] flex items-center gap-1">
                            <span className="font-semibold">{it.itemName || it.stockItemId?.name}:</span>
                            <span className="font-mono text-[#00ced1] font-bold">
                              {it.receivedQuantity || it.quantity} {it.unit}
                            </span>
                          </div>
                        ))}
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEvidence(g)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Evidence & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                              isAccepted
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-amber-500/15 text-amber-500'
                            }`}
                          >
                            {g.status?.replace('_', ' ')}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Supplier *</label>
                  <select
                    required
                    value={formData.supplierId}
                    onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Select Supplier...</option>
                    {suppliers.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Destination Warehouse *</label>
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
                  <label className="block font-semibold mb-1">Supplier Invoice Number *</label>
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
                  <label className="block font-semibold mb-1">Delivery Note Number</label>
                  <input
                    type="text"
                    placeholder="e.g. DN-8812"
                    value={formData.deliveryNoteNumber}
                    onChange={(e) => setFormData({ ...formData, deliveryNoteNumber: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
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

                {formData.items.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <select
                        value={row.stockItemId}
                        onChange={(e) => handleItemChange(idx, 'stockItemId', e.target.value)}
                        className="flex-1 p-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Select Catalog Item...</option>
                        {stockItems.map((it) => (
                          <option key={it._id} value={it._id}>
                            {it.name} ({it.code}) - {it.unit}
                          </option>
                        ))}
                      </select>

                      {formData.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(idx)}
                          className="ml-3 text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Delivered Qty (Pack)</label>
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
                        <label className="block text-[11px] text-slate-500 mb-0.5">Base Multiplier</label>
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
                          Total: {(Number(row.receivedQuantity || 0) * Number(row.multiplier || 1)).toFixed(2)} base
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Unit Cost (ETB)</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={row.unitCost}
                          onChange={(e) => handleItemChange(idx, 'unitCost', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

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
    </div>
  );
}
