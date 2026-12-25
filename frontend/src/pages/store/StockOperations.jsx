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
  Paperclip,
  Eye
} from 'lucide-react';
import inventoryService from '../../services/inventoryService';
import storeRequestService from '../../services/storeRequestService';
import { employeeService } from '../../services/hrService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

const formatEmployeeName = (emp) => {
  if (!emp) return '';
  if (emp.fullName) return emp.fullName;
  const full = [emp.name?.first, emp.name?.middle, emp.name?.last].filter(Boolean).join(' ');
  return full || [emp.firstName, emp.lastName].filter(Boolean).join(' ') || emp.email || emp.employeeNumber || '';
};

export default function StockOperations() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canApprove = hasAnyRole(user, MANAGEMENT_ROLES);
  const canReceiveTransfer = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);
  const canCreateOperation = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);

  const [activeTab, setActiveTab] = useState('adjustments');
  const [loading, setLoading] = useState(true);
  const [itemsList, setItemsList] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [viewOp, setViewOp] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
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
    adjustmentType: 'damage',
    direction: 'decrease',
    quantity: 1,
    reason: 'Damaged stock'
  });

  const [transferForm, setTransferForm] = useState({
    sourceWarehouseId: '',
    destinationWarehouseId: '',
    items: [{ stockItemId: '', quantity: 1 }],
    notes: ''
  });

  const [returnForm, setReturnForm] = useState({
    warehouseId: '',
    returnedByEmployeeId: '',
    items: [{ stockItemId: '', quantity: 1, condition: 'good' }],
    reason: 'Unused materials from finished job order'
  });

  const [wasteForm, setWasteForm] = useState({
    warehouseId: '',
    items: [{ stockItemId: '', quantity: 1, condition: 'damaged', wasteReason: 'offcut_scrap' }],
    disposalMethod: 'recycled',
    reason: 'Damaged / scrap write-off',
    remarks: ''
  });

  const [countForm, setCountForm] = useState({
    warehouseId: '',
    countDate: new Date().toISOString().split('T')[0],
    notes: 'Quarterly physical stock audit',
    items: [{ stockItemId: '', physicalQuantity: 0 }]
  });

  const loadTabData = async () => {
    try {
      setLoading(true);
      const [whRes, itemsRes, empRes] = await Promise.allSettled([
        inventoryService.getWarehouses(),
        inventoryService.getStockItems({ limit: 1000 }),
        employeeService.getEmployees({ limit: 100 })
      ]);

      if (whRes.status === 'fulfilled') {
        const whs = whRes.value.data || [];
        setWarehouses(whs);
        if (whs.length > 0) {
          setAdjustmentForm((prev) => ({ ...prev, warehouseId: prev.warehouseId || whs[0]._id }));
          setReturnForm((prev) => ({ ...prev, warehouseId: prev.warehouseId || whs[0]._id }));
          setWasteForm((prev) => ({ ...prev, warehouseId: prev.warehouseId || whs[0]._id }));
          setCountForm((prev) => ({ ...prev, warehouseId: prev.warehouseId || whs[0]._id }));
          setTransferForm((prev) => ({
            ...prev,
            sourceWarehouseId: prev.sourceWarehouseId || whs[0]._id,
            destinationWarehouseId: prev.destinationWarehouseId || (whs.length > 1 ? whs[1]._id : whs[0]._id)
          }));
        }
      }
      if (itemsRes.status === 'fulfilled') setStockItems(itemsRes.value.data || []);
      if (empRes.status === 'fulfilled') setEmployees(empRes.value.data?.employees || empRes.value.data || []);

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

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems: paginatedOps,
    totalItems: totalOps
  } = useSearchPagination(itemsList, {
    searchExtractor: (row) =>
      [
        row.adjustmentCode,
        row.transferCode,
        row.returnCode,
        row.wasteCode,
        row.countCode,
        row.reason,
        row.notes,
        row.remarks,
        row.disposalMethod,
        row.status,
        row.warehouseId?.name,
        row.sourceWarehouseId?.name,
        row.destinationWarehouseId?.name
      ].join(' ')
  });

  const handleCreateOperation = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      if (activeTab === 'adjustments') {
        await inventoryService.createStockAdjustment(adjustmentForm);
        setSuccessMsg('Stock adjustment recorded!');
      } else if (activeTab === 'transfers') {
        if (!transferForm.sourceWarehouseId || !transferForm.destinationWarehouseId) {
          setErrorMsg('Please select both source and destination warehouses');
          setSaving(false);
          return;
        }
        if (transferForm.sourceWarehouseId === transferForm.destinationWarehouseId) {
          setErrorMsg('Source and destination warehouses must be different');
          setSaving(false);
          return;
        }
        if (!transferForm.items[0]?.stockItemId) {
          setErrorMsg('Please select an item to transfer');
          setSaving(false);
          return;
        }
        await inventoryService.createStockTransfer({
          ...transferForm,
          items: transferForm.items.map((it) => ({
            ...it,
            sentQuantity: Number(it.quantity) || 0,
            quantity: Number(it.quantity) || 0
          }))
        });
        setSuccessMsg('Warehouse stock transfer dispatched!');
      } else if (activeTab === 'returns') {
        if (!returnForm.items[0]?.stockItemId) {
          setErrorMsg('Please select a returned stock item');
          setSaving(false);
          return;
        }
        await storeRequestService.createStaffReturn({
          ...returnForm,
          returnedByEmployeeId: returnForm.returnedByEmployeeId || undefined,
          items: returnForm.items.map((it) => ({
            ...it,
            returnedQuantity: Number(it.quantity) || 0,
            acceptedQuantity: Number(it.quantity) || 0,
            quantity: Number(it.quantity) || 0
          }))
        });
        setSuccessMsg('Staff return registered and returned to stock!');
      } else if (activeTab === 'waste') {
        if (!wasteForm.items[0]?.stockItemId) {
          setErrorMsg('Please select an item to write off');
          setSaving(false);
          return;
        }
        await storeRequestService.createSIVWaste({
          ...wasteForm,
          reason: wasteForm.reason || wasteForm.remarks || 'Scrap / waste write-off',
          items: wasteForm.items.map((it) => ({
            ...it,
            quantity: Number(it.quantity) || 0
          }))
        });
        setSuccessMsg('Scrap/waste write-off recorded!');
      } else if (activeTab === 'counts') {
        const validCountItems = countForm.items
          .filter((it) => it.stockItemId)
          .map((it) => ({
            ...it,
            physicalQuantity: Number(it.physicalQuantity ?? it.countedQuantity ?? 0)
          }));
        await inventoryService.createStockCount({
          ...countForm,
          items: validCountItems
        });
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

  const handleApproveOperation = async (id) => {
    try {
      setSaving(true);
      setErrorMsg('');
      if (activeTab === 'adjustments') {
        await inventoryService.approveStockAdjustment(id);
        setSuccessMsg('Stock adjustment approved and stock balance updated!');
      } else if (activeTab === 'transfers') {
        await inventoryService.approveStockTransfer(id);
        setSuccessMsg('Warehouse transfer approved and marked in transit!');
      } else if (activeTab === 'returns') {
        await storeRequestService.approveStaffReturn(id);
        setSuccessMsg('Staff return approved and stock credited back!');
      } else if (activeTab === 'waste') {
        await storeRequestService.approveSIVWaste(id);
        setSuccessMsg('Waste write-off approved and inventory deducted!');
      } else if (activeTab === 'counts') {
        await inventoryService.reconcileStockCount(id);
        setSuccessMsg('Physical stock count reconciled with inventory!');
      }
      loadTabData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Approval failed');
    } finally {
      setSaving(false);
    }
  };

  const handleReceiveTransfer = async (id) => {
    try {
      setSaving(true);
      setErrorMsg('');
      await inventoryService.receiveStockTransfer(id);
      setSuccessMsg('Warehouse transfer received and balances updated!');
      loadTabData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to receive transfer');
    } finally {
      setSaving(false);
    }
  };

  const openRejectModal = (row) => {
    setRejectTarget(row);
    setRejectionReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      setSaving(true);
      setErrorMsg('');
      const payload = { rejectionReason };
      if (activeTab === 'adjustments') {
        await inventoryService.rejectStockAdjustment(rejectTarget._id, payload);
        setSuccessMsg('Stock adjustment rejected.');
      } else if (activeTab === 'transfers') {
        await inventoryService.rejectStockTransfer(rejectTarget._id, payload);
        setSuccessMsg('Warehouse transfer cancelled.');
      } else if (activeTab === 'returns') {
        await storeRequestService.rejectStaffReturn(rejectTarget._id, payload);
        setSuccessMsg('Staff return rejected.');
      } else if (activeTab === 'waste') {
        await storeRequestService.rejectSIVWaste(rejectTarget._id, payload);
        setSuccessMsg('Waste write-off rejected.');
      } else if (activeTab === 'counts') {
        await inventoryService.cancelStockCount(rejectTarget._id, payload);
        setSuccessMsg('Stock count cancelled.');
      }
      setRejectModalOpen(false);
      setRejectTarget(null);
      loadTabData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Rejection failed');
    } finally {
      setSaving(false);
    }
  };

  const isPendingRow = (row) => {
    const s = row.status;
    if (activeTab === 'adjustments') return s === 'pending_approval' || s === 'draft';
    if (activeTab === 'transfers') return s === 'pending_approval' || s === 'draft';
    if (activeTab === 'returns') return s === 'pending_review';
    if (activeTab === 'waste') return s === 'pending_approval' || s === 'draft';
    if (activeTab === 'counts') return s === 'in_progress' || s === 'completed';
    return false;
  };

  const getStatusBadgeClass = (status) => {
    if (['approved', 'accepted', 'received', 'reconciled', 'written_off'].includes(status)) {
      return 'bg-emerald-500/15 text-emerald-400';
    }
    if (['rejected', 'cancelled'].includes(status)) {
      return 'bg-rose-500/15 text-rose-400';
    }
    if (status === 'in_transit') {
      return 'bg-sky-500/15 text-sky-400';
    }
    return 'bg-amber-500/15 text-amber-500';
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

          {canCreateOperation && (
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

      {/* Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAmharic ? 'በኮድ፣ ምክንያት፣ መጋዘን ወይም ሁኔታ ፈልግ...' : 'Search by reference code, reason, warehouse, or status...'}
        />
      </div>

      {/* Data Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የስራ መዝገቦች በመጫን ላይ...' : 'Loading operations records...'}
          </div>
        ) : totalOps === 0 ? (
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
                  <th className="pb-3">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedOps.map((row) => {
                  const pending = isPendingRow(row);
                  const inTransit = activeTab === 'transfers' && row.status === 'in_transit';

                  return (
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
                        <div className="text-[11px] text-slate-400">
                          {row.rejectionReason ? `Rejected: ${row.rejectionReason}` : row.remarks || ''}
                        </div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {row.warehouseId?.name ||
                          (row.sourceWarehouseId
                            ? `${row.sourceWarehouseId.name} -> ${row.destinationWarehouseId?.name || 'Store'}`
                            : row.fromWarehouseId
                            ? `${row.fromWarehouseId.name} -> ${row.toWarehouseId?.name || 'Store'}`
                            : 'Store')}
                      </td>

                      <td className="py-3.5 font-mono text-slate-800 dark:text-slate-200">
                        {row.items?.length === 1 && row.items[0]?.differenceQuantity !== undefined
                          ? `${row.items[0].differenceQuantity > 0 ? '+' : ''}${row.items[0].differenceQuantity} ${row.items[0].unit || 'units'}`
                          : row.items?.length === 1 && row.items[0]?.sentQuantity !== undefined
                          ? `${row.items[0].sentQuantity} ${row.items[0].unit || 'units'}`
                          : row.items?.length === 1 && row.items[0]?.returnedQuantity !== undefined
                          ? `${row.items[0].returnedQuantity} ${row.items[0].unit || 'units'}`
                          : row.items?.length === 1 && row.items[0]?.physicalQuantity !== undefined
                          ? `${row.items[0].physicalQuantity} ${row.items[0].unit || 'units'}`
                          : row.items?.length === 1 && row.items[0]?.quantity !== undefined
                          ? `${row.items[0].quantity} ${row.items[0].unit || 'units'}`
                          : row.items?.length
                          ? `${row.items.length} items`
                          : `${row.totalQuantity || row.quantity || 1} units`}
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${getStatusBadgeClass(row.status)}`}
                        >
                          {row.status || 'Completed'}
                        </span>
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewOp(row)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEvidence(row)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Evidence & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>

                          {pending && canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApproveOperation(row._id)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {activeTab === 'counts'
                                  ? isAmharic
                                    ? 'አጽድቅና አስተካክል'
                                    : 'Approve & Reconcile'
                                  : isAmharic
                                  ? 'አጽድቅ'
                                  : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openRejectModal(row)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {activeTab === 'counts'
                                  ? isAmharic
                                    ? 'ሰርዝ'
                                    : 'Cancel'
                                  : isAmharic
                                  ? 'ውድቅ አድርግ'
                                  : 'Reject'}
                              </button>
                            </>
                          )}

                          {pending && !canApprove && (
                            <span className="text-[11px] text-amber-500 font-semibold">
                              {isAmharic ? 'የሥራ አስኪያጅ ይሁንታ የሚጠብቅ' : 'Awaiting Manager Approval'}
                            </span>
                          )}

                          {inTransit && canReceiveTransfer && (
                            <button
                              type="button"
                              onClick={() => handleReceiveTransfer(row._id)}
                              disabled={saving}
                              className="px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] hover:bg-[#00ced1]/25 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isAmharic ? 'ተረክቧል' : 'Mark Received'}
                            </button>
                          )}

                          {canApprove && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(isAmharic ? 'ይህን መዝገብ መሰረዝ ይፈልጋሉ?' : 'Delete this operation record?')) return;
                                if (activeTab === 'adjustments') {
                                  await inventoryService.deleteStockAdjustment(row._id);
                                } else if (activeTab === 'transfers') {
                                  await inventoryService.deleteStockTransfer(row._id);
                                } else if (activeTab === 'counts') {
                                  await inventoryService.deleteStockCount(row._id);
                                } else if (activeTab === 'waste') {
                                  await storeRequestService.deleteSIVWaste(row._id);
                                } else if (activeTab === 'supplierReturns') {
                                  await storeRequestService.deleteGRVReturn(row._id);
                                }
                                fetchData();
                              }}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-colors cursor-pointer"
                              title={isAmharic ? 'ሰርዝ' : 'Delete'}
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
            totalItems={totalOps}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">Adjustment Type</label>
                      <select
                        value={adjustmentForm.adjustmentType}
                        onChange={(e) => {
                          const val = e.target.value;
                          const defaultDir = ['damage', 'expiration', 'theft_loss'].includes(val)
                            ? 'decrease'
                            : adjustmentForm.direction;
                          setAdjustmentForm({ ...adjustmentForm, adjustmentType: val, direction: defaultDir });
                        }}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="damage">Damage</option>
                        <option value="expiration">Expiration</option>
                        <option value="theft_loss">Theft / Loss</option>
                        <option value="count_discrepancy">Count Discrepancy</option>
                        <option value="data_correction">Data Correction</option>
                        <option value="revaluation">Revaluation</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Direction</label>
                      <select
                        value={adjustmentForm.direction}
                        onChange={(e) => setAdjustmentForm({ ...adjustmentForm, direction: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="decrease">Decrease Stock (-)</option>
                        <option value="increase">Increase Stock (+)</option>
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
                        required
                        value={transferForm.sourceWarehouseId}
                        onChange={(e) => setTransferForm({ ...transferForm, sourceWarehouseId: e.target.value })}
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
                        required
                        value={transferForm.destinationWarehouseId}
                        onChange={(e) => setTransferForm({ ...transferForm, destinationWarehouseId: e.target.value })}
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
                      required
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
                      required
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">Receiving Warehouse</label>
                      <select
                        required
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
                      <label className="block font-semibold mb-1">Returned By (Employee)</label>
                      <select
                        value={returnForm.returnedByEmployeeId}
                        onChange={(e) => setReturnForm({ ...returnForm, returnedByEmployeeId: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="">Select Employee (Optional)...</option>
                        {employees.map((emp) => (
                          <option key={emp._id} value={emp._id}>
                            {formatEmployeeName(emp)} ({emp.employeeNumber || 'Emp'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Stock Item Returned</label>
                    <select
                      required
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
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">Quantity Returned</label>
                      <input
                        type="number"
                        min="0.0001"
                        step="any"
                        required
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
                    <div>
                      <label className="block font-semibold mb-1">Item Condition</label>
                      <select
                        value={returnForm.items[0]?.condition || 'good'}
                        onChange={(e) =>
                          setReturnForm({
                            ...returnForm,
                            items: [{ ...returnForm.items[0], condition: e.target.value }]
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="good">Good (Reusable)</option>
                        <option value="damaged">Damaged</option>
                        <option value="defective">Defective</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Return Reason</label>
                    <input
                      type="text"
                      value={returnForm.reason}
                      onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </>
              )}

              {activeTab === 'waste' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">Warehouse</label>
                    <select
                      required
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
                      required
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
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">Scrap Quantity</label>
                      <input
                        type="number"
                        min="0.0001"
                        step="any"
                        required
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
                    <div>
                      <label className="block font-semibold mb-1">Condition</label>
                      <select
                        value={wasteForm.items[0]?.condition || 'damaged'}
                        onChange={(e) =>
                          setWasteForm({
                            ...wasteForm,
                            items: [{ ...wasteForm.items[0], condition: e.target.value }]
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="damaged">Damaged</option>
                        <option value="expired">Expired</option>
                        <option value="defective">Defective</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Waste Reason *</label>
                    <input
                      type="text"
                      required
                      value={wasteForm.reason}
                      onChange={(e) => setWasteForm({ ...wasteForm, reason: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </>
              )}

              {activeTab === 'counts' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">Audit Warehouse</label>
                    <select
                      required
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">Stock Item</label>
                      <select
                        value={countForm.items[0]?.stockItemId}
                        onChange={(e) =>
                          setCountForm({
                            ...countForm,
                            items: [{ ...countForm.items[0], stockItemId: e.target.value }]
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="">Select Item (Optional)...</option>
                        {stockItems.map((it) => (
                          <option key={it._id} value={it._id}>
                            {it.name} ({it.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Physical Counted Qty</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={countForm.items[0]?.physicalQuantity}
                        onChange={(e) =>
                          setCountForm({
                            ...countForm,
                            items: [{ ...countForm.items[0], physicalQuantity: e.target.value }]
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                      />
                    </div>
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
      {/* Reject / Cancel Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs"
          >
            <h3 className="text-base font-bold text-rose-500">
              {activeTab === 'counts' || activeTab === 'transfers'
                ? isAmharic
                  ? 'ተግባሩን ሰርዝ / ውድቅ አድርግ'
                  : 'Reject / Cancel Operation'
                : isAmharic
                ? 'ጥያቄውን ውድቅ አድርግ'
                : 'Reject Operation'}
            </h3>
            <p className="text-slate-500 dark:text-slate-400">
              {isAmharic
                ? 'እባክዎ ምክንያቱን ይግለጹ:'
                : 'Please provide a reason for rejecting this operation:'}
            </p>
            <textarea
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder={isAmharic ? 'ምክንያት...' : 'Reason for rejection / cancellation...'}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
            />
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRejectModalOpen(false);
                  setRejectTarget(null);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
              >
                {isAmharic ? 'ተመለስ' : 'Back'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? (isAmharic ? 'በመሰረዝ ላይ...' : 'Submitting...') : isAmharic ? 'አረጋግጥ' : 'Confirm'}
              </button>
            </div>
          </form>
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
        isOpen={Boolean(viewOp)}
        onClose={() => setViewOp(null)}
        icon={SlidersHorizontal}
        title={
          viewOp?.adjustmentCode ||
          viewOp?.transferCode ||
          viewOp?.returnCode ||
          viewOp?.wasteCode ||
          viewOp?.countCode ||
          'Stock Operation'
        }
        subtitle={viewOp ? `${activeTab.toUpperCase()} • ${new Date(viewOp.createdAt).toLocaleString()}` : ''}
        badge={
          viewOp
            ? {
                label: viewOp.status || 'Completed',
                className: getStatusBadgeClass(viewOp.status)
              }
            : null
        }
        sections={
          viewOp
            ? [
                {
                  title: isAmharic ? 'የስራ ዝርዝር' : 'Operation Details',
                  fields: [
                    {
                      label: isAmharic ? 'የማጣቀሻ ኮድ' : 'Reference Code',
                      value: viewOp.adjustmentCode || viewOp.transferCode || viewOp.returnCode || viewOp.wasteCode || viewOp.countCode || 'TX',
                      mono: true
                    },
                    { label: isAmharic ? 'ሁኔታ' : 'Status', value: viewOp.status || 'Completed', bold: true },
                    {
                      label: isAmharic ? 'መጋዘን' : 'Warehouse / Route',
                      value:
                        viewOp.warehouseId?.name ||
                        (viewOp.sourceWarehouseId
                          ? `${viewOp.sourceWarehouseId.name} -> ${viewOp.destinationWarehouseId?.name || 'Store'}`
                          : viewOp.fromWarehouseId
                          ? `${viewOp.fromWarehouseId.name} -> ${viewOp.toWarehouseId?.name || 'Store'}`
                          : 'Store')
                    },
                    { label: isAmharic ? 'ቀን' : 'Created Date', value: new Date(viewOp.createdAt).toLocaleString(), mono: true },
                    { label: isAmharic ? 'ምክንያት / ዝርዝር' : 'Reason / Details', value: viewOp.reason || viewOp.notes || viewOp.disposalMethod || '—', span: 2 },
                    { label: isAmharic ? 'ማስታወሻ' : 'Remarks', value: viewOp.remarks || '—', span: 2, hidden: !viewOp.remarks },
                    { label: isAmharic ? 'ውድቅ የተደረገበት ምክንያት' : 'Rejection Reason', value: viewOp.rejectionReason, span: 2, hidden: !viewOp.rejectionReason }
                  ]
                },
                {
                  title: isAmharic ? 'የዕቃዎች ዝርዝር' : 'Line Items',
                  type: 'table',
                  columns: [
                    { key: 'name', label: isAmharic ? 'ዕቃ' : 'Item' },
                    { key: 'qty', label: isAmharic ? 'ብዛት' : 'Quantity / Variance', align: 'right', mono: true, bold: true },
                    { key: 'notes', label: isAmharic ? 'ማብራሪያ' : 'Condition / Notes' }
                  ],
                  rows: (viewOp.items || []).map((it) => {
                    const qtyVal =
                      it.differenceQuantity !== undefined
                        ? `${it.differenceQuantity > 0 ? '+' : ''}${it.differenceQuantity}`
                        : it.sentQuantity ?? it.returnedQuantity ?? it.physicalQuantity ?? it.quantity ?? 0;
                    return {
                      name: it.stockItemId?.name || it.itemName || 'Item',
                      qty: `${qtyVal} ${it.unit || it.stockItemId?.unit || 'units'}`,
                      notes: it.condition || it.reason || it.notes || '—'
                    };
                  })
                },
                {
                  title: isAmharic ? 'የፈጸመውና ያጸደቀው' : 'Audit Information',
                  hidden: !canApprove && !canReceiveTransfer,
                  fields: [
                    { label: isAmharic ? 'የፈጠረው' : 'Created By', value: viewOp.createdBy?.email || formatEmployeeName(viewOp.returnedByEmployeeId) || '—' },
                    { label: isAmharic ? 'ያጸደቀው' : 'Approved / Reviewed By', value: viewOp.approvedBy?.email || viewOp.reviewedBy?.email || '—' }
                  ]
                }
              ]
            : []
        }
      />
    </div>
  );
}
