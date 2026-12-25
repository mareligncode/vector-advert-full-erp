import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RotateCcw,
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Paperclip,
  Trash2,
  Eye
} from 'lucide-react';
import storeRequestService from '../../services/storeRequestService';
import inventoryService from '../../services/inventoryService';
import { employeeService } from '../../services/hrService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import SearchableSelect from '../../components/common/SearchableSelect';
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

export default function StaffReturnList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canApprove = hasAnyRole(user, MANAGEMENT_ROLES);
  const isStoreAdmin = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);

  const [returns, setReturns] = useState([]);
  const [viewReturn, setViewReturn] = useState(null);
  const [warehouses, setWarehouses] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [sivs, setSivs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [targetReturnId, setTargetReturnId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'StaffReturn',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (ret) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'StaffReturn',
      entityId: ret._id,
      entityTitle: `Staff Return ${ret.returnCode}`
    });
  };

  const [formData, setFormData] = useState({
    warehouseId: '',
    sivId: '',
    returnedByEmployeeId: '',
    reason: 'Unused materials from finished job order',
    notes: '',
    items: [{ stockItemId: '', sivItemId: '', quantity: 1, condition: 'good' }]
  });

  const fetchData = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const [retRes, whRes, itemsRes, empRes, sivRes] = await Promise.allSettled([
        storeRequestService.getStaffReturns(),
        inventoryService.getWarehouses(),
        inventoryService.getStockItems({ limit: 1000 }),
        isStoreAdmin ? employeeService.getEmployees({ limit: 100 }) : Promise.resolve({ data: [] }),
        storeRequestService.getStoreIssueVouchers({ limit: 100 })
      ]);

      if (retRes.status === 'fulfilled') setReturns(retRes.value.data || []);
      if (whRes.status === 'fulfilled') {
        const whList = whRes.value.data || [];
        setWarehouses(whList);
        if (whList.length > 0) {
          setFormData((prev) => ({ ...prev, warehouseId: prev.warehouseId || whList[0]._id }));
        }
      }
      if (itemsRes.status === 'fulfilled') setStockItems(itemsRes.value.data || []);
      if (empRes.status === 'fulfilled') setEmployees(empRes.value.data?.employees || empRes.value.data || []);
      if (sivRes.status === 'fulfilled') setSivs(sivRes.value.data || []);
    } catch (err) {
      console.error('Error loading staff returns:', err);
      setErrorMsg('Failed to load staff returns');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const buildItemRowFromSivItem = (it) => {
    const stockObj = typeof it.stockItemId === 'object' ? it.stockItemId : stockItems.find((s) => s._id === it.stockItemId);
    const stockItemId = stockObj?._id || it.stockItemId || '';
    const unit = it.unit || stockObj?.unit || 'unit';
    const baseUnit = it.baseUnit || stockObj?.baseUnit || unit;
    const multiplier = Number(it.multiplier || stockObj?.multiplier || 1) || 1;
    const issuedQty = Number(it.issuedQuantity ?? it.quantity ?? 0);
    const issuedTotalQty = Number(it.issuedTotalQuantity || issuedQty * multiplier);
    return {
      stockItemId,
      sivItemId: it._id || '',
      itemName: it.itemName || stockObj?.name || 'Item',
      itemCode: stockObj?.code || '',
      unit,
      baseUnit,
      multiplier,
      issuedQuantity: issuedQty,
      issuedTotalQuantity: issuedTotalQty,
      returnUnitType: 'package',
      quantity: issuedQty || 1,
      condition: 'good'
    };
  };

  const handleSelectSIV = (sivId) => {
    if (!sivId) {
      setFormData((prev) => ({
        ...prev,
        sivId: '',
        items: [
          {
            stockItemId: '',
            sivItemId: '',
            returnUnitType: 'package',
            unit: '',
            baseUnit: '',
            multiplier: 1,
            quantity: 1,
            condition: 'good'
          }
        ]
      }));
      return;
    }

    const selectedSiv = sivs.find((s) => s._id === sivId);
    if (!selectedSiv) return;

    setFormData((prev) => ({
      ...prev,
      sivId,
      warehouseId: selectedSiv.warehouseId?._id || selectedSiv.warehouseId || prev.warehouseId,
      returnedByEmployeeId:
        selectedSiv.receivedByEmployeeId?._id ||
        selectedSiv.receivedByEmployeeId ||
        prev.returnedByEmployeeId,
      items:
        selectedSiv.items?.length > 0
          ? selectedSiv.items.map(buildItemRowFromSivItem)
          : [
              {
                stockItemId: '',
                sivItemId: '',
                returnUnitType: 'package',
                unit: '',
                baseUnit: '',
                multiplier: 1,
                quantity: 1,
                condition: 'good'
              }
            ]
    }));
  };

  const selectedSivObj = sivs.find((s) => s._id === formData.sivId) || null;
  const availableItemOptions = selectedSivObj
    ? (selectedSivObj.items || []).map((it) => {
        const stockObj = typeof it.stockItemId === 'object' ? it.stockItemId : stockItems.find((s) => s._id === it.stockItemId);
        const unit = it.unit || stockObj?.unit || 'unit';
        const baseUnit = it.baseUnit || stockObj?.baseUnit || unit;
        const mult = Number(it.multiplier || stockObj?.multiplier || 1) || 1;
        const issuedQty = Number(it.issuedQuantity ?? it.quantity ?? 0);
        const issuedTotal = Number(it.issuedTotalQuantity || issuedQty * mult);
        return {
          value: String(stockObj?._id || it.stockItemId),
          label: `${it.itemName || stockObj?.name || 'Item'}${stockObj?.code ? ` (${stockObj.code})` : ''}`,
          sublabel:
            baseUnit && baseUnit !== unit
              ? `Received: ${issuedQty} ${unit} (${issuedTotal} ${baseUnit}) • 1 ${unit} = ${mult} ${baseUnit}`
              : `Received: ${issuedQty} ${unit}`,
          searchText: `${it.itemName || stockObj?.name || ''} ${stockObj?.code || ''}`,
          sivItem: it
        };
      })
    : isStoreAdmin
    ? stockItems.map((it) => ({
        value: String(it._id),
        label: `${it.name} (${it.code})`,
        sublabel:
          it.baseUnit && it.baseUnit !== it.unit
            ? `1 ${it.unit} = ${it.multiplier || 1} ${it.baseUnit}`
            : it.unit,
        searchText: `${it.name} ${it.code}`
      }))
    : [];

  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          stockItemId: '',
          sivItemId: '',
          returnUnitType: 'package',
          unit: '',
          baseUnit: '',
          multiplier: 1,
          quantity: 1,
          condition: 'good'
        }
      ]
    }));
  };

  const handleRemoveItemRow = (idx) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx)
    }));
  };

  const handleItemRowChange = (idx, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      if (field === 'stockItemId') {
        if (selectedSivObj) {
          const matched = (selectedSivObj.items || []).find(
            (si) => String(si.stockItemId?._id || si.stockItemId) === String(value)
          );
          if (matched) {
            updated[idx] = buildItemRowFromSivItem(matched);
            return { ...prev, items: updated };
          }
        }
        const stockObj = stockItems.find((s) => String(s._id) === String(value));
        updated[idx] = {
          ...updated[idx],
          stockItemId: value,
          sivItemId: '',
          itemName: stockObj?.name || '',
          unit: stockObj?.unit || '',
          baseUnit: stockObj?.baseUnit || stockObj?.unit || '',
          multiplier: Number(stockObj?.multiplier || 1) || 1,
          returnUnitType: 'package'
        };
      } else {
        updated[idx] = { ...updated[idx], [field]: value };
      }
      return { ...prev, items: updated };
    });
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      if (!isStoreAdmin && !formData.sivId) {
        setErrorMsg(
          isAmharic
            ? 'እባክዎ ከቀድሞው የዕቃ ጥያቄዎ የተሰጠዎትን SIV ሰነድ ይምረጡ'
            : 'Please select an issued SIV from your previous Staff Request'
        );
        setSaving(false);
        return;
      }

      if (!formData.warehouseId) {
        setErrorMsg(isAmharic ? 'እባክዎ መጋዘን ይምረጡ' : 'Please select a receiving warehouse');
        setSaving(false);
        return;
      }

      const validItems = formData.items.filter((it) => it.stockItemId);
      if (!validItems.length) {
        setErrorMsg(isAmharic ? 'እባክዎ ቢያንስ አንድ ዕቃ ይምረጡ' : 'Please select at least one returned item');
        setSaving(false);
        return;
      }

      await storeRequestService.createStaffReturn({
        ...formData,
        sivId: formData.sivId || undefined,
        returnedByEmployeeId: formData.returnedByEmployeeId || undefined,
        items: validItems.map((it) => {
          const rawQty = Number(it.quantity) || 0;
          const mult = Number(it.multiplier) || 1;
          const isBase = it.returnUnitType === 'base';
          const returnedQty = isBase
            ? (mult > 0 ? Number((rawQty / mult).toFixed(4)) : rawQty)
            : Number(rawQty.toFixed(4));
          const returnedTotal = isBase
            ? Number(rawQty.toFixed(4))
            : Number((rawQty * mult).toFixed(4));

          return {
            ...it,
            sivItemId: it.sivItemId || undefined,
            returnUnitType: it.returnUnitType || 'package',
            inputQuantity: rawQty,
            returnedQuantity: returnedQty,
            returnedTotalQuantity: returnedTotal,
            acceptedQuantity: returnedQty,
            acceptedTotalQuantity: returnedTotal,
            quantity: returnedQty
          };
        })
      });

      setSuccessMsg('Staff return submitted for manager approval!');
      setModalOpen(false);
      setFormData((prev) => ({
        ...prev,
        sivId: '',
        returnedByEmployeeId: '',
        reason: 'Unused materials from finished job order',
        notes: '',
        items: [
          {
            stockItemId: '',
            sivItemId: '',
            returnUnitType: 'package',
            unit: '',
            baseUnit: '',
            multiplier: 1,
            quantity: 1,
            condition: 'good'
          }
        ]
      }));
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit staff return');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      setSaving(true);
      setErrorMsg('');
      await storeRequestService.approveStaffReturn(id);
      setSuccessMsg('Staff return approved and stock credited back!');
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to approve staff return');
    } finally {
      setSaving(false);
    }
  };

  const openRejectModal = (id) => {
    setTargetReturnId(id);
    setRejectionReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!targetReturnId) return;
    try {
      setSaving(true);
      setErrorMsg('');
      await storeRequestService.rejectStaffReturn(targetReturnId, { rejectionReason });
      setSuccessMsg('Staff return rejected.');
      setRejectModalOpen(false);
      setTargetReturnId(null);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to reject staff return');
    } finally {
      setSaving(false);
    }
  };

  const filteredReturns = statusFilter
    ? returns.filter((r) => r.status === statusFilter)
    : returns;

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems: paginatedReturns,
    totalItems: totalReturns
  } = useSearchPagination(filteredReturns, {
    searchExtractor: (ret) =>
      [
        ret.returnCode,
        ret.returnedByName,
        formatEmployeeName(ret.returnedByEmployeeId),
        ret.returnedBy?.email,
        ret.reason,
        ret.warehouseId?.name,
        ret.status,
        ...(ret.items || []).map((it) => it.stockItemId?.name || '')
      ].join(' ')
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <RotateCcw className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የሰራተኞች የዕቃ ተመላሽ (Staff Returns)' : 'Staff Material Returns'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Unused, surplus, or defective materials returned from staff/workshops back into warehouse stock.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            title="Refresh"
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
              {isStoreAdmin
                ? isAmharic
                  ? 'ተመላሽ መዝግብ'
                  : 'Record Staff Return'
                : isAmharic
                ? 'ተመላሽ / ብክነት ላክ'
                : 'Return / Report Waste'}
            </span>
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

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-wrap items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAmharic ? 'በኮድ፣ ሰራተኛ፣ ምክንያት ወይም እቃ ፈልግ...' : 'Search by return code, employee, reason, or item...'}
          className="w-full sm:min-w-[220px]"
        />
        <div className="w-full sm:w-52">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
          >
            <option value="">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
            <option value="pending_review">{isAmharic ? 'ይሁንታ የሚጠብቅ' : 'Pending Review'}</option>
            <option value="accepted">{isAmharic ? 'የፀደቀ (Accepted)' : 'Accepted'}</option>
            <option value="rejected">{isAmharic ? 'ውድቅ የተደረገ' : 'Rejected'}</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የተመላሽ መዝገቦች በመጫን ላይ...' : 'Loading staff returns...'}
          </div>
        ) : totalReturns === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም የሰራተኛ ተመላሽ አልተገኘም።'
              : 'No staff material returns found. Click "Record Staff Return" to log a return.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የተመላሽ ኮድ' : 'Return Code'}</th>
                  <th className="pb-3">{isAmharic ? 'መላሽና ምክንያት' : 'Returned By & Reason'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘን' : 'Warehouse'}</th>
                  <th className="pb-3">{isAmharic ? 'የተመለሱ ዕቃዎች' : 'Items Returned'}</th>
                  <th className="pb-3">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedReturns.map((ret) => {
                  const isPending = ret.status === 'pending_review';
                  const isAccepted = ret.status === 'accepted' || ret.status === 'partially_accepted';
                  return (
                    <tr key={ret._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                        {ret.returnCode}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {new Date(ret.returnDate || ret.createdAt).toLocaleDateString()}
                        </span>
                      </td>

                      <td className="py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {ret.returnedByName ||
                            formatEmployeeName(ret.returnedByEmployeeId) ||
                            ret.returnedBy?.email ||
                            'Staff Member'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ret.rejectionReason
                            ? `Rejected: ${ret.rejectionReason}`
                            : ret.reason || ret.items?.[0]?.reason || 'Material return'}
                        </div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300 font-medium">
                        {ret.warehouseId?.name || 'Main Warehouse'}
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {ret.items?.map((it, idx) => (
                          <div key={idx} className="text-[11px] flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold">{it.stockItemId?.name || 'Item'}:</span>
                            <span className="font-mono text-[#00ced1] font-bold">
                              {it.returnedQuantity ?? it.acceptedQuantity} {it.unit || it.stockItemId?.unit || 'unit'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] capitalize text-slate-500 dark:text-slate-400">
                              {it.condition || 'good'}
                            </span>
                          </div>
                        ))}
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                            isPending
                              ? 'bg-amber-500/15 text-amber-500'
                              : isAccepted
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {ret.status}
                        </span>
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewReturn(ret)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEvidence(ret)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Evidence & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>

                          {isPending && canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprove(ret._id)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {isAmharic ? 'አጽድቅ' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openRejectModal(ret._id)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {isAmharic ? 'ውድቅ አድርግ' : 'Reject'}
                              </button>
                            </>
                          )}

                          {isPending && !canApprove && (
                            <span className="text-[11px] text-amber-500 font-semibold">
                              {isAmharic ? 'የሥራ አስኪያጅ ይሁንታ የሚጠብቅ' : 'Awaiting Manager Approval'}
                            </span>
                          )}
                          {canApprove && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(isAmharic ? `ተመላሽ "${ret.returnCode}" መሰረዝ ይፈልጋሉ?` : `Delete return "${ret.returnCode}"?`)) return;
                                await storeRequestService.deleteStaffReturn(ret._id);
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
            totalItems={totalReturns}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      {/* Modal: Record Staff Return */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-[#00ced1]" />
                <span>{isAmharic ? 'የሰራተኛ ዕቃ ተመላሽ መዝግብ' : 'Record Staff Material Return'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-[#00ced1]/5 border border-[#00ced1]/20">
                <label className="block font-bold text-[#00ced1] mb-1">
                  {isStoreAdmin
                    ? isAmharic
                      ? 'ከSIV ሰነድ ጋር አያይዝ (አማራጭ)'
                      : 'Link to Issued SIV (Optional)'
                    : isAmharic
                    ? 'ከቀድሞ የዕቃ ጥያቄዎ SIV ይምረጡ *'
                    : 'Select Issued SIV (from your Staff Request) *'}
                </label>
                {sivs.length === 0 && !isStoreAdmin ? (
                  <p className="text-[11px] text-amber-500">
                    {isAmharic
                      ? 'እስካሁን በSIV የተሰጠዎት ዕቃ የለም።'
                      : 'No items have been issued to you via SIV yet.'}
                  </p>
                ) : (
                  <SearchableSelect
                    required={!isStoreAdmin}
                    value={formData.sivId}
                    onChange={(val) => handleSelectSIV(val)}
                    placeholder={
                      isStoreAdmin
                        ? isAmharic
                          ? 'ቀጥታ ተመላሽ (ያለ SIV)'
                          : 'Direct Return (No linked SIV)'
                        : isAmharic
                        ? 'የተሰጠዎትን SIV ይምረጡ...'
                        : 'Select your issued SIV...'
                    }
                    searchPlaceholder={isAmharic ? 'SIV ፈልግ...' : 'Search by SIV code, request code, or item...'}
                    options={[
                      ...(isStoreAdmin
                        ? [{ value: '', label: isAmharic ? 'ቀጥታ ተመላሽ (ያለ SIV)' : 'Direct Return (No linked SIV)' }]
                        : []),
                      ...sivs.map((s) => ({
                        value: s._id,
                        label: `${s.sivCode} — ${s.staffRequestId?.requestCode ? `Req ${s.staffRequestId.requestCode} • ` : ''}${s.issuedToName || s.warehouseId?.name || 'SIV'}`,
                        sublabel: `${s.items?.length || 0} items`,
                        searchText: `${s.sivCode} ${s.staffRequestId?.requestCode || ''} ${s.issuedToName || ''} ${s.warehouseId?.name || ''}`
                      }))
                    ]}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'ተቀባይ መጋዘን *' : 'Receiving Warehouse *'}
                  </label>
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

                {isStoreAdmin && (
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isAmharic ? 'መላሽ ሰራተኛ' : 'Returned By (Employee)'}
                    </label>
                    <select
                      value={formData.returnedByEmployeeId}
                      onChange={(e) => setFormData({ ...formData, returnedByEmployeeId: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">{isAmharic ? 'ሰራተኛ ይምረጡ (አማራጭ)...' : 'Select Employee (Optional)...'}</option>
                      {employees.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {formatEmployeeName(emp)} ({emp.employeeNumber || 'Emp'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAmharic ? 'የተመላሽ ምክንያት *' : 'Return Reason *'}
                </label>
                <input
                  type="text"
                  required
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {selectedSivObj
                      ? isAmharic
                        ? 'ከተመረጠው SIV የተረከቧቸው ዕቃዎች'
                        : 'Returned Items (From Selected SIV)'
                      : isAmharic
                      ? 'የተመለሱ ዕቃዎች'
                      : 'Returned Items'}
                  </span>
                  {(isStoreAdmin || selectedSivObj) && (
                    <button
                      type="button"
                      onClick={handleAddItemRow}
                      className="text-xs text-[#00ced1] hover:underline font-bold cursor-pointer"
                    >
                      {isAmharic ? '+ ሌላ ዕቃ ጨምር' : '+ Add Another Item'}
                    </button>
                  )}
                </div>

                {!isStoreAdmin && !selectedSivObj ? (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 text-xs">
                    {isAmharic
                      ? 'ዕቃ ለመመለስ ወይም ብክነት ለመመዝገብ መጀመሪያ ከላይ ከቀድሞ የዕቃ ጥያቄዎ SIV ይምረጡ።'
                      : 'Please select one of your issued SIVs above to choose items you received.'}
                  </div>
                ) : (
                  formData.items.map((row, idx) => {
                    const hasDualUnit = Boolean(row.baseUnit && row.unit && row.baseUnit !== row.unit);
                    const mult = Number(row.multiplier) || 1;
                    const isBase = row.returnUnitType === 'base';
                    const rawQty = Number(row.quantity) || 0;
                    const convertedHint = hasDualUnit
                      ? isBase
                        ? `= ${mult > 0 ? Number((rawQty / mult).toFixed(4)) : rawQty} ${row.unit}`
                        : `= ${Number((rawQty * mult).toFixed(4))} ${row.baseUnit}`
                      : '';
                    const maxAllowed =
                      selectedSivObj && row.stockItemId
                        ? isBase
                          ? Number(row.issuedTotalQuantity || (row.issuedQuantity || 0) * mult)
                          : Number(row.issuedQuantity || 0)
                        : undefined;

                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-2"
                      >
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                          <div className="flex-1 min-w-[180px]">
                            <SearchableSelect
                              required
                              value={row.stockItemId}
                              onChange={(val) => handleItemRowChange(idx, 'stockItemId', val)}
                              placeholder={
                                selectedSivObj
                                  ? isAmharic
                                    ? 'ከSIV የተቀበሉትን ዕቃ ይምረጡ...'
                                    : 'Select received item from SIV...'
                                  : isAmharic
                                  ? 'ዕቃ ይምረጡ...'
                                  : 'Select Stock Item...'
                              }
                              searchPlaceholder={isAmharic ? 'ዕቃ ፈልግ...' : 'Search item...'}
                              options={availableItemOptions}
                              emptyText={
                                selectedSivObj
                                  ? 'No matching received items in this SIV'
                                  : 'No matching items'
                              }
                            />
                          </div>

                          {/* Unit Selection (Package vs Base Unit) */}
                          <div className="w-28">
                            <select
                              value={row.returnUnitType || 'package'}
                              onChange={(e) => handleItemRowChange(idx, 'returnUnitType', e.target.value)}
                              disabled={!row.stockItemId || !hasDualUnit}
                              className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                              aria-label={isAmharic ? 'መለኪያ ምረጥ' : 'Select Unit'}
                            >
                              <option value="package">{row.unit || 'Unit'}</option>
                              {hasDualUnit && (
                                <option value="base">{row.baseUnit}</option>
                              )}
                            </select>
                          </div>

                          <div className="w-24">
                            <input
                              type="number"
                              min="0.0001"
                              max={maxAllowed > 0 ? maxAllowed : undefined}
                              step="any"
                              required
                              value={row.quantity}
                              onChange={(e) => handleItemRowChange(idx, 'quantity', e.target.value)}
                              className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-right"
                            />
                          </div>

                          <div className="w-32">
                            <select
                              value={row.condition || 'good'}
                              onChange={(e) => handleItemRowChange(idx, 'condition', e.target.value)}
                              className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                            >
                              <option value="good">Good</option>
                              <option value="damaged">Damaged</option>
                              <option value="defective">Defective</option>
                            </select>
                          </div>

                          {formData.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItemRow(idx)}
                              className="p-1.5 text-rose-400 hover:text-rose-300 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        {(hasDualUnit || (selectedSivObj && row.stockItemId)) && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-500 dark:text-slate-400 px-1">
                            <span>
                              {selectedSivObj && row.stockItemId
                                ? `${isAmharic ? 'የተረከቡት መጠን:' : 'Received:'} ${row.issuedQuantity} ${row.unit}${
                                    hasDualUnit ? ` (${row.issuedTotalQuantity} ${row.baseUnit})` : ''
                                  }`
                                : ''}
                            </span>
                            {hasDualUnit && (
                              <span className="text-[#00ced1] font-bold">
                                1 {row.unit} = {mult} {row.baseUnit} &nbsp;•&nbsp; {convertedHint}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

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
                      ? 'በማስገባት ላይ...'
                      : 'Submitting...'
                    : isAmharic
                    ? 'ተመላሽ አስገባ'
                    : 'Submit Return'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs"
          >
            <h3 className="text-base font-bold text-rose-500">
              {isAmharic ? 'የሰራተኛ ተመላሽ ውድቅ አድርግ' : 'Reject Staff Return'}
            </h3>
            <p className="text-slate-500 dark:text-slate-400">
              {isAmharic ? 'እባክዎ ውድቅ የተደረገበትን ምክንያት ይግለጹ:' : 'Please provide a reason for rejecting this return:'}
            </p>
            <textarea
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder={isAmharic ? 'ምክንያት...' : 'Reason for rejection...'}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
            />
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRejectModalOpen(false);
                  setTargetReturnId(null);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
              >
                {isAmharic ? 'ተመለስ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? (isAmharic ? 'በመሰረዝ ላይ...' : 'Rejecting...') : isAmharic ? 'አረጋግጥ' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}

      <EvidenceDrawer
        isOpen={evidenceDrawer.isOpen}
        onClose={() => setEvidenceDrawer((prev) => ({ ...prev, isOpen: false }))}
        entityType={evidenceDrawer.entityType}
        entityId={evidenceDrawer.entityId}
        entityTitle={evidenceDrawer.entityTitle}
      />

      <DetailViewModal
        isOpen={Boolean(viewReturn)}
        onClose={() => setViewReturn(null)}
        icon={RotateCcw}
        title={viewReturn?.returnCode || 'Staff Material Return'}
        subtitle={
          viewReturn
            ? `${viewReturn.warehouseId?.name || 'Main Warehouse'} • ${new Date(viewReturn.returnDate || viewReturn.createdAt).toLocaleString()}`
            : ''
        }
        badge={
          viewReturn
            ? {
                label: viewReturn.status,
                className:
                  viewReturn.status === 'pending_review'
                    ? 'bg-amber-500/15 text-amber-500'
                    : viewReturn.status === 'accepted' || viewReturn.status === 'partially_accepted'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-rose-500/15 text-rose-400'
              }
            : null
        }
        sections={
          viewReturn
            ? [
                {
                  title: isAmharic ? 'የተመላሽ መረጃ' : 'Return Information',
                  fields: [
                    { label: isAmharic ? 'የተመላሽ ኮድ' : 'Return Code', value: viewReturn.returnCode, mono: true },
                    { label: isAmharic ? 'መላሽ' : 'Returned By', value: viewReturn.returnedByName || formatEmployeeName(viewReturn.returnedByEmployeeId) || viewReturn.returnedBy?.email || 'Staff Member', bold: true },
                    { label: isAmharic ? 'መጋዘን' : 'Warehouse', value: viewReturn.warehouseId?.name || 'Main Warehouse' },
                    { label: isAmharic ? 'የተመለሰበት ቀን' : 'Return Date', value: new Date(viewReturn.returnDate || viewReturn.createdAt).toLocaleString(), mono: true },
                    { label: isAmharic ? 'ምክንያት' : 'Reason', value: viewReturn.reason || viewReturn.items?.[0]?.reason || 'Material return', span: 2 },
                    { label: isAmharic ? 'ውድቅ የተደረገበት ምክንያት' : 'Rejection Reason', value: viewReturn.rejectionReason, span: 2, hidden: !viewReturn.rejectionReason }
                  ]
                },
                {
                  title: isAmharic ? 'የተመለሱ ዕቃዎች' : 'Returned Items',
                  type: 'table',
                  columns: [
                    { key: 'name', label: isAmharic ? 'ዕቃ' : 'Item' },
                    { key: 'qty', label: isAmharic ? 'የተመለሰ ብዛት' : 'Returned Qty', align: 'right', mono: true, bold: true },
                    { key: 'accepted', label: isAmharic ? 'የተቀበለው ብዛት' : 'Accepted Qty', align: 'right', mono: true },
                    { key: 'condition', label: isAmharic ? 'ሁኔታ' : 'Condition' }
                  ],
                  rows: (viewReturn.items || []).map((it) => ({
                    name: it.stockItemId?.name || it.itemName || 'Item',
                    qty: `${it.returnedQuantity ?? 0} ${it.unit || it.stockItemId?.unit || 'unit'}`,
                    accepted: it.acceptedQuantity !== undefined ? `${it.acceptedQuantity} ${it.unit || it.stockItemId?.unit || 'unit'}` : '—',
                    condition: it.condition || 'good'
                  }))
                },
                {
                  title: isAmharic ? 'ማስታወሻና ግምገማ' : 'Review & Notes',
                  fields: [
                    { label: isAmharic ? 'የገመገመው' : 'Reviewed By', value: viewReturn.reviewedBy?.email || viewReturn.approvedBy?.email || '—', hidden: !canApprove },
                    { label: isAmharic ? 'ማስታወሻ' : 'Notes', value: viewReturn.notes || viewReturn.remarks || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />
    </div>
  );
}
