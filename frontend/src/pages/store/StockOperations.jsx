import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  SlidersHorizontal,
  ArrowRightLeft,
  RotateCcw,
  Trash2,
  CheckSquare,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Paperclip
} from 'lucide-react';
import inventoryService from '../../services/inventoryService';
import storeRequestService from '../../services/storeRequestService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

export default function StockOperations() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [activeTab, setActiveTab] = useState('adjustments');
  const [loading, setLoading] = useState(true);
  const [itemsList, setItemsList] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'StockAdjustment',
    entityId: '',
    entityTitle: ''
  });

  const getEntityTypeForTab = () => {
    switch (activeTab) {
      case 'adjustments':
        return 'StockAdjustment';
      case 'transfers':
        return 'StockTransfer';
      case 'returns':
        return 'StaffReturn';
      case 'waste':
        return 'SIVWaste';
      case 'counts':
        return 'StockCount';
      default:
        return 'StockAdjustment';
    }
  };

  const openEvidence = (row) => {
    const type = getEntityTypeForTab();
    const code =
      row.adjustmentCode || row.transferCode || row.returnCode || row.wasteCode || row.countCode || 'Record';
    setEvidenceDrawer({
      isOpen: true,
      entityType: type,
      entityId: row._id,
      entityTitle: `${type}: ${code}`
    });
  };

  // Form states
  const [adjustmentForm, setAdjustmentForm] = useState({
    warehouseId: '',
    stockItemId: '',
    adjustmentType: 'decrease',
    quantity: 1,
    reason: 'damaged'
  });

  const [transferForm, setTransferForm] = useState({
    fromWarehouseId: '',
    toWarehouseId: '',
    items: [{ stockItemId: '', quantity: 1 }],
    notes: ''
  });

  const [returnForm, setReturnForm] = useState({
    warehouseId: '',
    items: [{ stockItemId: '', quantity: 1, condition: 'good' }],
    reason: 'Unused materials from finished job order'
  });

  const [wasteForm, setWasteForm] = useState({
    warehouseId: '',
    items: [{ stockItemId: '', quantity: 1, wasteReason: 'offcut_scrap' }],
    disposalMethod: 'recycled',
    remarks: ''
  });

  const [countForm, setCountForm] = useState({
    warehouseId: '',
    countDate: new Date().toISOString().split('T')[0],
    notes: 'Quarterly physical stock audit',
    items: [{ stockItemId: '', countedQuantity: 0 }]
  });

  const loadTabData = async () => {
    try {
      setLoading(true);
      const [whRes, itemsRes] = await Promise.allSettled([
        inventoryService.getWarehouses(),
        inventoryService.getStockItems({ limit: 1000 })
      ]);

      if (whRes.status === 'fulfilled') {
        const whs = whRes.value.data || [];
        setWarehouses(whs);
        if (whs.length > 0) {
          setAdjustmentForm((prev) => ({ ...prev, warehouseId: whs[0]._id }));
          setReturnForm((prev) => ({ ...prev, warehouseId: whs[0]._id }));
          setWasteForm((prev) => ({ ...prev, warehouseId: whs[0]._id }));
          setCountForm((prev) => ({ ...prev, warehouseId: whs[0]._id }));
          if (whs.length > 1) {
            setTransferForm((prev) => ({
              ...prev,
              fromWarehouseId: whs[0]._id,
              toWarehouseId: whs[1]._id
            }));
          }
        }
      }
      if (itemsRes.status === 'fulfilled') setStockItems(itemsRes.value.data || []);

      if (activeTab === 'adjustments') {
        const res = await inventoryService.getStockAdjustments();
        setItemsList(res.data || []);
      } else if (activeTab === 'transfers') {
        const res = await inventoryService.getStockTransfers();
        setItemsList(res.data || []);
      } else if (activeTab === 'returns') {
        const res = await storeRequestService.getStaffReturns();
        setItemsList(res.data || []);
      } else if (activeTab === 'waste') {
        const res = await storeRequestService.getSIVWastes();
        setItemsList(res.data || []);
      } else if (activeTab === 'counts') {
        const res = await inventoryService.getStockCounts();
        setItemsList(res.data || []);
      }
    } catch (err) {
      console.error('Error fetching tab data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTabData();
  }, [activeTab]);

  const handleCreateOperation = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      if (activeTab === 'adjustments') {
        await inventoryService.createStockAdjustment(adjustmentForm);
        setSuccessMsg('Stock adjustment recorded!');
      } else if (activeTab === 'transfers') {
        await inventoryService.createStockTransfer(transferForm);
        setSuccessMsg('Warehouse stock transfer dispatched!');
      } else if (activeTab === 'returns') {
        await storeRequestService.createStaffReturn(returnForm);
        setSuccessMsg('Staff return registered and returned to stock!');
      } else if (activeTab === 'waste') {
        await storeRequestService.createSIVWaste(wasteForm);
        setSuccessMsg('Scrap/waste write-off recorded!');
      } else if (activeTab === 'counts') {
        await inventoryService.createStockCount(countForm);
        setSuccessMsg('Physical stock count registered!');
      }

      setModalOpen(false);
      loadTabData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Operation failed');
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
            <SlidersHorizontal className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የእቃ ማስተካከያና ዝውውር ስራዎች' : 'Stock Operations & Logistics'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የመጋዘን ዝውውሮች፣ የሰራተኛ ተመላሾች፣ የብልሽት ማስተካከያዎች፣ ብክነት መሰረዝ እና አካላዊ የክምችት ቆጠራዎች።'
              : 'Warehouse transfers, staff returns, damage adjustments, scrap write-offs, and physical stock count audits.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadTabData}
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
            <span>
              {activeTab === 'adjustments' && (isAmharic ? 'አዲስ ማስተካከያ' : 'New Adjustment')}
              {activeTab === 'transfers' && (isAmharic ? 'አዲስ ዝውውር' : 'New Transfer')}
              {activeTab === 'returns' && (isAmharic ? 'ተመላሽ መዝግብ' : 'Record Return')}
              {activeTab === 'waste' && (isAmharic ? 'ብክነት መዝግብ' : 'Write-Off Scrap')}
              {activeTab === 'counts' && (isAmharic ? 'ቆጠራ ጀምር' : 'Start Stock Count')}
            </span>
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

      {/* Operation Tabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'adjustments', label: isAmharic ? 'የክምችት ማስተካከያ' : 'Stock Adjustments', icon: SlidersHorizontal },
          { id: 'transfers', label: isAmharic ? 'የመጋዘን ዝውውር' : 'Warehouse Transfers', icon: ArrowRightLeft },
          { id: 'returns', label: isAmharic ? 'የሰራተኛ ተመላሽ' : 'Staff Returns', icon: RotateCcw },
          { id: 'waste', label: isAmharic ? 'ብክነትና ውድቅ' : 'Scrap & Waste Write-offs', icon: Trash2 },
          { id: 'counts', label: isAmharic ? 'አካላዊ የክምችት ቆጠራ' : 'Physical Stock Audits', icon: CheckSquare }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20'
                  : 'bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-200/80 dark:border-slate-800/80'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Data Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የስራ መዝገቦች በመጫን ላይ...' : 'Loading operations records...'}
          </div>
        ) : itemsList.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic ? 'ለዚህ ክፍል የተመዘገበ መረጃ የለም።' : 'No records found for this operation category.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የማጣቀሻ ኮድ / ቀን' : 'Reference Code / Date'}</th>
                  <th className="pb-3">{isAmharic ? 'ዝርዝር' : 'Details'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘን' : 'Warehouse'}</th>
                  <th className="pb-3">{isAmharic ? 'ዕቃዎች / ብዛት' : 'Items / Qty'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {itemsList.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                      {row.adjustmentCode || row.transferCode || row.returnCode || row.wasteCode || row.countCode || 'TX'}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        {new Date(row.createdAt).toLocaleDateString()}
                      </span>
                    </td>

                    <td className="py-3.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {row.reason || row.notes || row.disposalMethod || 'General Operation'}
                      </div>
                      <div className="text-[11px] text-slate-400">{row.remarks || ''}</div>
                    </td>

                    <td className="py-3.5 text-slate-600 dark:text-slate-300">
                      {row.warehouseId?.name ||
                        (row.fromWarehouseId ? `${row.fromWarehouseId.name} -> ${row.toWarehouseId?.name}` : 'Store')}
                    </td>

                    <td className="py-3.5 font-mono text-slate-800 dark:text-slate-200">
                      {row.items?.length ? `${row.items.length} items` : `${row.quantity || 1} units`}
                    </td>

                    <td className="py-3.5 pr-1 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEvidence(row)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title="Evidence & Notes"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-[10px] uppercase">
                          {row.status || 'Completed'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: New Operation */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {activeTab === 'adjustments' && (isAmharic ? 'አዲስ የክምችት ማስተካከያ' : 'New Stock Adjustment')}
                {activeTab === 'transfers' && (isAmharic ? 'የመጋዘን ዝውውር ላክ' : 'Dispatch Warehouse Transfer')}
                {activeTab === 'returns' && (isAmharic ? 'የሰራተኛ ተመላሽ መዝግብ' : 'Record Staff Return')}
                {activeTab === 'waste' && (isAmharic ? 'ብክነትና ውድቅ መዝግብ' : 'Scrap & Waste Write-off')}
                {activeTab === 'counts' && (isAmharic ? 'አካላዊ የክምችት ቆጠራ ጀምር' : 'Start Physical Stock Audit')}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOperation} className="p-6 overflow-y-auto space-y-4 text-xs">
              {activeTab === 'adjustments' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">Warehouse</label>
                    <select
                      value={adjustmentForm.warehouseId}
                      onChange={(e) => setAdjustmentForm({ ...adjustmentForm, warehouseId: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      {warehouses.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Stock Item</label>
                    <select
                      required
                      value={adjustmentForm.stockItemId}
                      onChange={(e) => setAdjustmentForm({ ...adjustmentForm, stockItemId: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      <option value="">Select Stock Item...</option>
                      {stockItems.map((it) => (
                        <option key={it._id} value={it._id}>
                          {it.name} ({it.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">Direction</label>
                      <select
                        value={adjustmentForm.adjustmentType}
                        onChange={(e) => setAdjustmentForm({ ...adjustmentForm, adjustmentType: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="decrease">Decrease Stock (Lost/Damaged)</option>
                        <option value="increase">Increase Stock (Found surplus)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Quantity</label>
                      <input
                        type="number"
                        min="0.0001"
                        step="any"
                        required
                        value={adjustmentForm.quantity}
                        onChange={(e) => setAdjustmentForm({ ...adjustmentForm, quantity: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Adjustment Reason</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Broken during crane movement"
                      value={adjustmentForm.reason}
                      onChange={(e) => setAdjustmentForm({ ...adjustmentForm, reason: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </>
              )}

              {activeTab === 'transfers' && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">From Warehouse</label>
                      <select
                        value={transferForm.fromWarehouseId}
                        onChange={(e) => setTransferForm({ ...transferForm, fromWarehouseId: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        {warehouses.map((w) => (
                          <option key={w._id} value={w._id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">To Destination Warehouse</label>
                      <select
                        value={transferForm.toWarehouseId}
                        onChange={(e) => setTransferForm({ ...transferForm, toWarehouseId: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        {warehouses.map((w) => (
                          <option key={w._id} value={w._id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Stock Item</label>
                    <select
                      value={transferForm.items[0]?.stockItemId}
                      onChange={(e) =>
                        setTransferForm({
                          ...transferForm,
                          items: [{ ...transferForm.items[0], stockItemId: e.target.value }]
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      <option value="">Select Item to Transfer...</option>
                      {stockItems.map((it) => (
                        <option key={it._id} value={it._id}>
                          {it.name} ({it.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Transfer Quantity</label>
                    <input
                      type="number"
                      min="0.0001"
                      step="any"
                      value={transferForm.items[0]?.quantity}
                      onChange={(e) =>
                        setTransferForm({
                          ...transferForm,
                          items: [{ ...transferForm.items[0], quantity: e.target.value }]
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                </>
              )}

              {activeTab === 'returns' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">Receiving Warehouse</label>
                    <select
                      value={returnForm.warehouseId}
                      onChange={(e) => setReturnForm({ ...returnForm, warehouseId: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      {warehouses.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Stock Item Returned</label>
                    <select
                      value={returnForm.items[0]?.stockItemId}
                      onChange={(e) =>
                        setReturnForm({
                          ...returnForm,
                          items: [{ ...returnForm.items[0], stockItemId: e.target.value }]
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      <option value="">Select Item...</option>
                      {stockItems.map((it) => (
                        <option key={it._id} value={it._id}>
                          {it.name} ({it.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Quantity Returned</label>
                    <input
                      type="number"
                      min="0.0001"
                      step="any"
                      value={returnForm.items[0]?.quantity}
                      onChange={(e) =>
                        setReturnForm({
                          ...returnForm,
                          items: [{ ...returnForm.items[0], quantity: e.target.value }]
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                </>
              )}

              {activeTab === 'waste' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">Warehouse</label>
                    <select
                      value={wasteForm.warehouseId}
                      onChange={(e) => setWasteForm({ ...wasteForm, warehouseId: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      {warehouses.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Item to Scrap / Write Off</label>
                    <select
                      value={wasteForm.items[0]?.stockItemId}
                      onChange={(e) =>
                        setWasteForm({
                          ...wasteForm,
                          items: [{ ...wasteForm.items[0], stockItemId: e.target.value }]
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      <option value="">Select Item...</option>
                      {stockItems.map((it) => (
                        <option key={it._id} value={it._id}>
                          {it.name} ({it.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Scrap Quantity</label>
                    <input
                      type="number"
                      min="0.0001"
                      step="any"
                      value={wasteForm.items[0]?.quantity}
                      onChange={(e) =>
                        setWasteForm({
                          ...wasteForm,
                          items: [{ ...wasteForm.items[0], quantity: e.target.value }]
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                </>
              )}

              {activeTab === 'counts' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">Audit Warehouse</label>
                    <select
                      value={countForm.warehouseId}
                      onChange={(e) => setCountForm({ ...countForm, warehouseId: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      {warehouses.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Count Notes</label>
                    <input
                      type="text"
                      value={countForm.notes}
                      onChange={(e) => setCountForm({ ...countForm, notes: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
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
                      ? 'በማስኬድ ላይ...'
                      : 'Processing...'
                    : isAmharic
                    ? 'ተግባሩን አረጋግጥ'
                    : 'Confirm Operation'}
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
