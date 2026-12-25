import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ClipboardCheck,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Check,
  X,
  Send,
  AlertCircle,
  CheckCircle2,
  Calendar,
  User,
  ArrowRight,
  Paperclip,
  Trash2,
  Eye
} from 'lucide-react';
import storeRequestService from '../../services/storeRequestService';
import inventoryService from '../../services/inventoryService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MANAGEMENT_ROLES, STORE_ADMIN_ROLES } from '../../utils/rbac';

export default function StaffRequisitionList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canApprove = hasAnyRole(user, MANAGEMENT_ROLES);
  const isStoreAdmin = hasAnyRole(user, STORE_ADMIN_ROLES);

  const [requests, setRequests] = useState([]);
  const [viewRequest, setViewRequest] = useState(null);
  const [stockItems, setStockItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [jobOrders, setJobOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [approveModal, setApproveModal] = useState({
    isOpen: false,
    request: null,
    comment: '',
    items: []
  });
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [targetRequestId, setTargetRequestId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'StaffRequest',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (req) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'StaffRequest',
      entityId: req._id,
      entityTitle: `Requisition ${req.requestCode} (${req.purpose})`
    });
  };

  // Form state for creating staff requisition - complete backend model fields
  const [formData, setFormData] = useState({
    requestType: 'workshop',
    jobOrderId: '',
    jobOrderNumber: '',
    isSupplemental: false,
    purpose: '',
    notes: '',
    requiredDate: new Date().toISOString().split('T')[0],
    warehouseId: '',
    items: [{ stockItemId: '', requestUnitType: 'package', requestedQuantity: 1, purpose: '', notes: '' }]
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter) params.approvalStatus = statusFilter;
      if (typeFilter) params.requestType = typeFilter;

      const [reqRes, itemsRes, whRes, joRes] = await Promise.allSettled([
        storeRequestService.getStaffRequests(params),
        inventoryService.getStockItems({ limit: 1000 }),
        inventoryService.getWarehouses(),
        storeRequestService.getJobOrders()
      ]);

      if (reqRes.status === 'fulfilled') setRequests(reqRes.value.data || []);
      if (itemsRes.status === 'fulfilled') setStockItems(itemsRes.value.data || []);
      if (whRes.status === 'fulfilled') setWarehouses(whRes.value.data || []);
      if (joRes.status === 'fulfilled') setJobOrders(joRes.value.data?.jobOrders || joRes.value.data || []);
    } catch (err) {
      console.error('Error fetching staff requests:', err);
      setErrorMsg('Failed to load requisitions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter, typeFilter]);

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems: paginatedRequests,
    totalItems: totalRequests
  } = useSearchPagination(requests, {
    searchExtractor: (r) =>
      [
        r.requestCode,
        r.requestedBy?.email,
        r.approvedBy?.email,
        r.purpose,
        r.requestType,
        r.approvalStatus,
        r.issuedStatus,
        ...(r.items || []).map((it) => it.stockItemId?.name || it.itemName || '')
      ].join(' ')
  });

  const openApproveModal = (req) => {
    setErrorMsg('');
    setApproveModal({
      isOpen: true,
      request: req,
      comment: '',
      items: (req.items || []).map((it) => ({
        _id: it._id,
        itemName: it.stockItemId?.name || it.itemName || 'Item',
        unit: it.stockItemId?.unit || it.unit || '',
        baseUnit: it.baseUnit || it.stockItemId?.baseUnit || '',
        multiplier: Number(it.multiplier || it.stockItemId?.multiplier || 1) || 1,
        requestedQuantity: Number(it.requestedQuantity ?? it.quantity ?? 0),
        requestedTotalQuantity: Number(it.requestedTotalQuantity ?? 0),
        approvedQuantity: Number(it.requestedQuantity ?? it.quantity ?? 0)
      }))
    });
  };

  const handleConfirmApprove = async (e) => {
    e.preventDefault();
    if (!approveModal.request) return;
    try {
      setSaving(true);
      setErrorMsg('');
      await storeRequestService.approveStaffRequest(approveModal.request._id, {
        approvalComment: approveModal.comment.trim() || undefined,
        items: approveModal.items.map((it) => ({
          _id: it._id,
          approvedQuantity: Math.min(
            Math.max(0, Number(it.approvedQuantity) || 0),
            Number(it.requestedQuantity) || 0
          )
        }))
      });
      setSuccessMsg(
        isAmharic
          ? 'መጠየቂያው በተፈቀደው መጠን ጸድቋል! በSIV ወጪ ማድረግ ይቻላል።'
          : 'Requisition approved with allowed quantities! Items can now be issued via SIV.'
      );
      setApproveModal({ isOpen: false, request: null, comment: '', items: [] });
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to approve request');
    } finally {
      setSaving(false);
    }
  };

  const openRejectModal = (id) => {
    setTargetRequestId(id);
    setRejectionReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await storeRequestService.rejectStaffRequest(targetRequestId, { rejectionReason });
      setSuccessMsg('Requisition rejected.');
      setRejectModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to reject request');
    } finally {
      setSaving(false);
    }
  };

  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, { stockItemId: '', requestUnitType: 'package', requestedQuantity: 1, purpose: '', notes: '' }]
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
        const itemObj = stockItems.find((s) => s._id === value);
        updated[idx] = {
          ...updated[idx],
          stockItemId: value,
          requestUnitType: updated[idx].requestUnitType || 'package',
          itemCode: itemObj?.code || '',
          itemName: itemObj?.name || '',
          unit: itemObj?.unit || '',
          baseUnit: itemObj?.baseUnit || '',
          multiplier: itemObj?.multiplier || 1,
          multiplierNumerator: itemObj?.multiplierNumerator || 1,
          multiplierDenominator: itemObj?.multiplierDenominator || 1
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

      if (!formData.items.length || !formData.items[0].stockItemId) {
        setErrorMsg(isAmharic ? 'እባክዎ ቢያንስ አንድ ዕቃ ይምረጡ' : 'Please select at least one stock item');
        setSaving(false);
        return;
      }

      const formattedItems = formData.items.map((it) => {
        const rawQty = Number(it.requestedQuantity) || 0;
        const multiplier = Number(it.multiplier) || 1;
        const isBase = it.requestUnitType === 'base';

        const requestedQty = isBase
          ? (multiplier > 0 ? Number((rawQty / multiplier).toFixed(4)) : rawQty)
          : Number(rawQty.toFixed(4));
        const requestedTotalQty = isBase
          ? Number(rawQty.toFixed(4))
          : Number((rawQty * multiplier).toFixed(4));

        return {
          ...it,
          requestUnitType: it.requestUnitType || 'package',
          requestedQuantity: requestedQty,
          requestedTotalQuantity: requestedTotalQty
        };
      });

      await storeRequestService.createStaffRequest({
        ...formData,
        jobOrderId: formData.jobOrderId || undefined,
        jobOrderNumber: formData.jobOrderNumber || undefined,
        warehouseId: formData.warehouseId || (warehouses[0] ? warehouses[0]._id : undefined),
        items: formattedItems
      });

      setSuccessMsg('Requisition submitted successfully!');
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit requisition');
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
            <ClipboardCheck className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የሰራተኞች መጠየቂያዎች (Staff Requisitions)' : 'Staff Material Requisitions'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Requisitions from workshop, production, design, and office staff requiring storekeeper approval &amp; issuance.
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
            <span>{isAmharic ? 'አዲስ መጠየቂያ አቅርብ' : 'New Requisition'}</span>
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
          placeholder={isAmharic ? 'በኮድ፣ ጠያቂ፣ ዓላማ ወይም እቃ ፈልግ...' : 'Search by code, requester, purpose, or item...'}
          className="w-full sm:min-w-[220px]"
        />
        <div className="w-full sm:w-48">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
          >
            <option value="">{isAmharic ? 'ሁሉም ይሁንታዎች (All Status)' : 'All Approval Statuses'}</option>
            <option value="pending">{isAmharic ? 'ይሁንታ የሚጠብቅ' : 'Pending Approval'}</option>
            <option value="approved">{isAmharic ? 'የፀደቀ' : 'Approved'}</option>
            <option value="rejected">{isAmharic ? 'ውድቅ የተደረገ' : 'Rejected'}</option>
          </select>
        </div>

        <div className="w-full sm:w-48">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
          >
            <option value="">{isAmharic ? 'ሁሉም አይነቶች (All Types)' : 'All Request Types'}</option>
            <option value="workshop">{isAmharic ? 'ዎርክሾፕ / ምርት' : 'Workshop / Production'}</option>
            <option value="office">{isAmharic ? 'ቢሮ እና አስተዳደር' : 'Office & Admin'}</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የሰራተኞች መጠየቂያዎች በመጫን ላይ...' : 'Loading requisitions...'}
          </div>
        ) : totalRequests === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም የዕቃ መጠየቂያ አልተገኘም። ለመጠየቅ "አዲስ መጠየቂያ አቅርብ" የሚለውን ይጫኑ።'
              : 'No material requisitions found. Click "New Requisition" to request items.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የጥያቄ ኮድ' : 'Request Code'}</th>
                  <th className="pb-3">{isAmharic ? 'ጠያቂና ዓላማ' : 'Requested By & Purpose'}</th>
                  <th className="pb-3">{isAmharic ? 'አይነት' : 'Type'}</th>
                  <th className="pb-3">{isAmharic ? 'የተጠየቁ ዕቃዎች' : 'Items Requested'}</th>
                  <th className="pb-3">{isAmharic ? 'የተፈቀደ መጠን' : 'Allowed Qty'}</th>
                  <th className="pb-3">{isAmharic ? 'ይሁንታ' : 'Approval'}</th>
                  <th className="pb-3">{isAmharic ? 'ያጸደቀው' : 'Approved By'}</th>
                  <th className="pb-3">{isAmharic ? 'ወጪ ሁኔታ' : 'Issuance'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'የመጋዘን ተግባር' : 'Store Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedRequests.map((r) => {
                  const isPending = r.approvalStatus === 'pending';
                  const isApproved =
                    r.approvalStatus === 'approved' || r.approvalStatus === 'partially_approved';
                  const isIssued = r.issuedStatus === 'fully_issued';

                  return (
                    <tr key={r._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                        {r.requestCode}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </span>
                      </td>

                      <td className="py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {r.requestedBy?.email || 'Staff Member'}
                        </div>
                        <div className="text-[11px] text-slate-500">{r.purpose || 'No purpose specified'}</div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300 capitalize">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">
                          {r.requestType}
                        </span>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {r.items?.map((it, idx) => (
                          <div key={idx} className="text-[11px] flex items-center gap-1 flex-wrap">
                            <span className="font-semibold">{it.stockItemId?.name || it.itemName || 'Item'}:</span>
                            <span className="font-mono text-[#00ced1] font-bold">
                              {it.requestedQuantity ?? it.quantity} {it.stockItemId?.unit || it.unit || ''}
                            </span>
                            {it.requestedTotalQuantity > 0 && (it.baseUnit || it.stockItemId?.baseUnit) && (
                              <span className="font-mono text-slate-400">
                                ({it.requestedTotalQuantity} {it.baseUnit || it.stockItemId?.baseUnit})
                              </span>
                            )}
                          </div>
                        ))}
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {isPending ? (
                          <span className="text-[11px] text-slate-400">—</span>
                        ) : (
                          r.items?.map((it, idx) => {
                            const allowedQty = Number(it.approvedQuantity ?? 0);
                            const reqQty = Number(it.requestedQuantity ?? it.quantity ?? 0);
                            const unit = it.stockItemId?.unit || it.unit || '';
                            const baseUnit = it.baseUnit || it.stockItemId?.baseUnit || '';
                            const reduced = allowedQty < reqQty && r.approvalStatus !== 'rejected';
                            return (
                              <div key={idx} className="text-[11px] flex items-center gap-1 flex-wrap">
                                <span
                                  className={`font-mono font-bold ${
                                    r.approvalStatus === 'rejected' || allowedQty === 0
                                      ? 'text-rose-400'
                                      : reduced
                                      ? 'text-amber-500'
                                      : 'text-emerald-400'
                                  }`}
                                >
                                  {r.approvalStatus === 'rejected' ? 0 : allowedQty} {unit}
                                </span>
                                {it.approvedTotalQuantity > 0 && baseUnit && baseUnit !== unit && (
                                  <span className="font-mono text-slate-400">
                                    ({it.approvedTotalQuantity} {baseUnit})
                                  </span>
                                )}
                              </div>
                            );
                          })
                        )}
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                            isPending
                              ? 'bg-amber-500/15 text-amber-500'
                              : r.approvalStatus === 'partially_approved'
                              ? 'bg-sky-500/15 text-sky-400'
                              : isApproved
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {r.approvalStatus?.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {r.approvedBy?.email ? (
                          <div>
                            <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                              {r.approvedBy.email}
                            </div>
                            {r.approvedAt && (
                              <div className="text-[10px] text-slate-400">
                                {new Date(r.approvedAt).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5">
                        {(() => {
                          const rawStatus = r.issuedStatus || 'not_issued';
                          const displayStatus =
                            r.approvalStatus === 'partially_approved' &&
                            (rawStatus === 'unissued' || rawStatus === 'not_issued')
                              ? 'partially_issued'
                              : rawStatus;
                          return (
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-mono ${
                                isIssued
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : displayStatus === 'partially_issued'
                                  ? 'bg-sky-500/10 text-sky-400'
                                  : 'bg-slate-500/10 text-slate-400'
                              }`}
                            >
                              {displayStatus}
                            </span>
                          );
                        })()}
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewRequest(r)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEvidence(r)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Attachments & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>

                          {isPending && canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => openApproveModal(r)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] transition-colors cursor-pointer"
                              >
                                {isAmharic ? 'አጽድቅ' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openRejectModal(r._id)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-bold text-[11px] transition-colors cursor-pointer"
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
                          {isApproved && !isIssued && (
                            <span className="text-[11px] text-emerald-400 font-semibold">
                              {isAmharic ? 'ለወጪ ዝግጁ (SIV)' : 'Ready for SIV'}
                            </span>
                          )}
                          {canApprove && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(isAmharic ? `መጠየቂያ "${r.requestCode}" መሰረዝ ይፈልጋሉ?` : `Delete requisition "${r.requestCode}"?`)) return;
                                await storeRequestService.deleteStaffRequest(r._id);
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
            totalItems={totalRequests}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      {/* Modal: New Requisition */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-[#00ced1]" />
                <span>{isAmharic ? 'የሰራተኞች የዕቃ መጠየቂያ አቅርብ' : 'Submit Staff Material Requisition'}</span>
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የጥያቄ አይነት *' : 'Request Type *'}
                  </label>
                  <select
                    value={formData.requestType}
                    onChange={(e) => setFormData({ ...formData, requestType: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    <option value="workshop">{isAmharic ? 'ዎርክሾፕ / ምርት' : 'Workshop / Production'}</option>
                    <option value="office">{isAmharic ? 'ቢሮ / አስተዳደር' : 'Office / Administrative'}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የስራ ትዕዛዝ (Job Order - አማራጭ)' : 'Job Order (Optional)'}
                  </label>
                  <select
                    value={formData.jobOrderId}
                    onChange={(e) => {
                      const jo = jobOrders.find((j) => j._id === e.target.value);
                      setFormData({
                        ...formData,
                        jobOrderId: e.target.value,
                        jobOrderNumber: jo?.jobOrderNumber || ''
                      });
                    }}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    <option value="">
                      {formData.requestType === 'workshop'
                        ? isAmharic
                          ? 'የስራ ትዕዛዝ ይምረጡ (አማራጭ)...'
                          : 'Select Job Order (Optional)...'
                        : isAmharic
                        ? 'ለቢሮ አያስፈልግም'
                        : 'N/A (Office)'}
                    </option>
                    {jobOrders.map((jo) => (
                      <option key={jo._id} value={jo._id}>
                        {jo.jobOrderNumber} - {jo.projectTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'መጋዘን' : 'Warehouse'}
                  </label>
                  <select
                    value={formData.warehouseId}
                    onChange={(e) => setFormData({ ...formData, warehouseId: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    <option value="">{isAmharic ? 'ዋናው ማዕከላዊ መጋዘን' : 'Default Central Store'}</option>
                    {warehouses.map((wh) => (
                      <option key={wh._id} value={wh._id}>
                        {wh.name} ({wh.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የሚፈለግበት ቀን' : 'Required Date'}
                  </label>
                  <input
                    type="date"
                    value={formData.requiredDate}
                    onChange={(e) => setFormData({ ...formData, requiredDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="isSupplemental"
                    checked={formData.isSupplemental}
                    onChange={(e) => setFormData({ ...formData, isSupplemental: e.target.checked })}
                    className="w-4 h-4 rounded text-[#00ced1] focus:ring-[#00ced1]"
                  />
                  <label htmlFor="isSupplemental" className="font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    {isAmharic ? 'ተጨማሪ የዕቃ መጠየቂያ (Supplemental)' : 'Is Supplemental Requisition (Extra materials for job order)'}
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAmharic ? 'ዓላማ / የፕሮጀክት ማብራሪያ *' : 'Purpose / Project Remarks *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isAmharic ? 'ምሳሌ፡ ለንግድ ባንክ ቢልቦርድ ፊደላት ማምረቻ' : 'e.g. Urgent production run for Commercial Bank billboard letters'}
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAmharic ? 'አጠቃላይ ማስታወሻ' : 'General Notes'}
                </label>
                <input
                  type="text"
                  placeholder={isAmharic ? 'ተጨማሪ መግለጫ...' : 'Additional specifications or handling notes...'}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Items Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {isAmharic ? 'የተጠየቁ ዕቃዎች' : 'Requested Items'}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-xs text-[#00ced1] hover:underline font-bold"
                  >
                    {isAmharic ? '+ ሌላ ዕቃ ጨምር' : '+ Add Another Item'}
                  </button>
                </div>

                {formData.items.map((row, idx) => {
                  const mult = Number(row.multiplier) || 1;
                  const qtyNum = Number(row.requestedQuantity) || 0;
                  const isBase = row.requestUnitType === 'base';
                  const computedPkgQty = isBase
                    ? (mult > 0 ? Number((qtyNum / mult).toFixed(4)) : qtyNum)
                    : qtyNum;
                  const computedBaseQty = isBase
                    ? qtyNum
                    : Number((qtyNum * mult).toFixed(4));

                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <div className="flex-1 min-w-[180px]">
                          <select
                            required
                            value={row.stockItemId}
                            onChange={(e) => handleItemRowChange(idx, 'stockItemId', e.target.value)}
                            className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                          >
                            <option value="">{isAmharic ? 'ከመጋዘን ዕቃ ይምረጡ...' : 'Select Existing Stock Item...'}</option>
                            {stockItems.map((it) => (
                              <option key={it._id} value={it._id}>
                                {it.name} ({it.code}) — {Number(it.totalQuantityOnHand ?? it.initialQuantity ?? 0).toLocaleString()} {it.unit}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="w-36">
                          <select
                            value={row.requestUnitType || 'package'}
                            onChange={(e) => handleItemRowChange(idx, 'requestUnitType', e.target.value)}
                            disabled={!row.stockItemId}
                            className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-[11px]"
                            title={isAmharic ? 'የመጠየቂያ መለኪያ ይምረጡ' : 'Choose Package Unit or Base Unit'}
                          >
                            <option value="package">
                              {isAmharic ? 'በጥቅል:' : 'Package:'} {row.unit || (isAmharic ? 'ጥቅል' : 'Unit')}
                            </option>
                            <option value="base">
                              {isAmharic ? 'በመሠረታዊ:' : 'Base:'} {row.baseUnit || row.unit || (isAmharic ? 'መሠረታዊ' : 'Base')}
                            </option>
                          </select>
                        </div>

                        <div className="w-24">
                          <input
                            type="number"
                            min="0.0001"
                            step="any"
                            required
                            placeholder={isAmharic ? 'ብዛት' : 'Qty'}
                            value={row.requestedQuantity}
                            onChange={(e) => handleItemRowChange(idx, 'requestedQuantity', e.target.value)}
                            className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-right"
                          />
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

                      {row.stockItemId && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 bg-[#00ced1]/5 border border-[#00ced1]/20 rounded-lg font-mono">
                          <span className="text-slate-500">
                            {isAmharic ? 'ብዜት (Multiplier):' : 'Multiplier:'}{' '}
                            <strong className="text-slate-700 dark:text-slate-300">
                              1 {row.unit} = {mult} {row.baseUnit || row.unit}
                            </strong>
                          </span>
                          <span className="text-[#00ced1] font-bold">
                            {computedPkgQty} {row.unit} = {computedBaseQty} {row.baseUnit || row.unit}
                          </span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder={isAmharic ? 'የዕቃው ልዩ ዓላማ (አማራጭ)...' : 'Item specific purpose (optional)...'}
                          value={row.purpose || ''}
                          onChange={(e) => handleItemRowChange(idx, 'purpose', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-[11px] text-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="text"
                          placeholder={isAmharic ? 'የዕቃ ማስታወሻ / መግለጫ...' : 'Item notes / specs...'}
                          value={row.notes || ''}
                          onChange={(e) => handleItemRowChange(idx, 'notes', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-[11px] text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  );
                })}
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
                      ? 'በመላክ ላይ...'
                      : 'Submitting...'
                    : isAmharic
                    ? 'መጠየቂያውን ላክ'
                    : 'Submit Requisition'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-bold text-rose-500">
              {isAmharic ? 'የሰራተኛ መጠየቂያ ውድቅ አድርግ' : 'Reject Staff Requisition'}
            </h3>
            <p className="text-slate-500">
              {isAmharic ? 'እባክዎ መጠየቂያው ውድቅ የተደረገበትን ምክንያት ይግለጹ:' : 'Please provide a reason for rejecting this material requisition:'}
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder={isAmharic ? 'ምሳሌ፡ በመጋዘን ውስጥ በቂ ዕቃ የለም...' : 'e.g. Insufficient warehouse stock; item reserved for ongoing project...'}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
            />
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? isAmharic
                    ? 'በመሰረዝ ላይ...'
                    : 'Rejecting...'
                  : isAmharic
                  ? 'ውድቅ ማድረግን አረጋግጥ'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Approve & Set Allowed Quantities Modal */}
      {approveModal.isOpen && approveModal.request && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmApprove}
            className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-emerald-400 flex items-center gap-2">
                  <Check className="w-5 h-5" />
                  <span>
                    {isAmharic
                      ? `መጠየቂያ አጽድቅና መጠን ወስን (${approveModal.request.requestCode})`
                      : `Approve & Set Allowed Qty (${approveModal.request.requestCode})`}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {approveModal.request.requestedBy?.email || 'Staff'} • {approveModal.request.purpose || ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApproveModal({ isOpen: false, request: null, comment: '', items: [] })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {approveModal.items.map((it, idx) => {
                const hasDualUnit = Boolean(it.baseUnit && it.unit && it.baseUnit !== it.unit);
                const allowedBase = Number(((Number(it.approvedQuantity) || 0) * it.multiplier).toFixed(4));
                return (
                  <div
                    key={it._id || idx}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{it.itemName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {isAmharic ? 'የተጠየቀ:' : 'Requested:'} {it.requestedQuantity} {it.unit}
                        {hasDualUnit ? ` (${it.requestedTotalQuantity} ${it.baseUnit})` : ''}
                      </div>
                      {hasDualUnit && (
                        <div className="text-[10px] text-[#00ced1] font-mono">
                          {isAmharic ? 'የተፈቀደ:' : 'Allowed:'} {allowedBase} {it.baseUnit}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min="0"
                        max={it.requestedQuantity}
                        step="any"
                        required
                        value={it.approvedQuantity}
                        onChange={(e) => {
                          const val = e.target.value;
                          setApproveModal((prev) => {
                            const updated = [...prev.items];
                            updated[idx] = { ...updated[idx], approvedQuantity: val };
                            return { ...prev, items: updated };
                          });
                        }}
                        className="w-24 p-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono font-bold text-right text-emerald-400 focus:outline-none focus:border-emerald-500"
                      />
                      <span className="text-[11px] font-mono text-slate-400 w-12 truncate">{it.unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isAmharic ? 'የማጽደቂያ ማስታወሻ (አማራጭ)' : 'Approval Comment (Optional)'}
              </label>
              <textarea
                rows={2}
                value={approveModal.comment}
                onChange={(e) => setApproveModal((prev) => ({ ...prev, comment: e.target.value }))}
                placeholder={
                  isAmharic
                    ? 'ምሳሌ፡ ባለው ክምችት መሰረት መጠኑ ተቀንሷል...'
                    : 'e.g. Reduced quantity based on available stock...'
                }
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setApproveModal({ isOpen: false, request: null, comment: '', items: [] })}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? isAmharic
                    ? 'በማጽደቅ ላይ...'
                    : 'Approving...'
                  : isAmharic
                  ? 'ማጽደቅን አረጋግጥ'
                  : 'Confirm Approval'}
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
        isOpen={Boolean(viewRequest)}
        onClose={() => setViewRequest(null)}
        icon={ClipboardCheck}
        title={viewRequest?.requestCode || 'Staff Requisition'}
        subtitle={
          viewRequest
            ? `${viewRequest.requestType || 'General'} • ${new Date(viewRequest.createdAt).toLocaleString()}`
            : ''
        }
        badge={
          viewRequest
            ? {
                label: viewRequest.approvalStatus,
                className:
                  viewRequest.approvalStatus === 'pending'
                    ? 'bg-amber-500/15 text-amber-500'
                    : viewRequest.approvalStatus === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-rose-500/15 text-rose-400'
              }
            : null
        }
        sections={
          viewRequest
            ? [
                {
                  title: isAmharic ? 'የጥያቄ መረጃ' : 'Requisition Information',
                  fields: [
                    { label: isAmharic ? 'የጥያቄ ኮድ' : 'Request Code', value: viewRequest.requestCode, mono: true },
                    { label: isAmharic ? 'አይነት' : 'Request Type', value: viewRequest.requestType, bold: true },
                    { label: isAmharic ? 'ጠያቂ' : 'Requested By', value: viewRequest.requestedBy?.email || 'Staff Member' },
                    { label: isAmharic ? 'መጋዘን' : 'Target Warehouse', value: viewRequest.warehouseId?.name || '—' },
                    { label: isAmharic ? 'ዓላማ' : 'Purpose', value: viewRequest.purpose || '—', span: 2 },
                    { label: isAmharic ? 'ማስታወሻ' : 'Notes', value: viewRequest.notes || viewRequest.remarks || '—', span: 2 }
                  ]
                },
                {
                  title: isAmharic ? 'የተጠየቁ ዕቃዎች' : 'Requested Items',
                  type: 'table',
                  columns: [
                    { key: 'name', label: isAmharic ? 'ዕቃ' : 'Item' },
                    { key: 'qty', label: isAmharic ? 'ብዛት' : 'Requested Qty', align: 'right', mono: true, bold: true },
                    { key: 'baseQty', label: isAmharic ? 'መሠረታዊ ብዛት' : 'Base Total Qty', align: 'right', mono: true },
                    { key: 'notes', label: isAmharic ? 'ማብራሪያ' : 'Remarks' }
                  ],
                  rows: (viewRequest.items || []).map((it) => ({
                    name: it.stockItemId?.name || it.itemName || 'Item',
                    qty: `${it.requestedQuantity ?? it.quantity ?? 0} ${it.stockItemId?.unit || it.unit || ''}`,
                    baseQty:
                      it.requestedTotalQuantity > 0 && (it.baseUnit || it.stockItemId?.baseUnit)
                        ? `${it.requestedTotalQuantity} ${it.baseUnit || it.stockItemId?.baseUnit}`
                        : '—',
                    notes: it.notes || it.remarks || '—'
                  }))
                },
                {
                  title: isAmharic ? 'የይሁንታና ወጪ ሁኔታ' : 'Approval & Issuance Status',
                  fields: [
                    { label: isAmharic ? 'የይሁንታ ሁኔታ' : 'Approval Status', value: viewRequest.approvalStatus, bold: true },
                    { label: isAmharic ? 'ወጪ ሁኔታ' : 'Issuance Status', value: viewRequest.issuedStatus || 'not_issued', mono: true },
                    {
                      label: isAmharic ? 'ያጸደቀው / የገመገመው' : 'Reviewed By',
                      value: viewRequest.approvedBy?.email || viewRequest.reviewedBy?.email || '—',
                      hidden: !isStoreAdmin && !canApprove
                    },
                    {
                      label: isAmharic ? 'የተፈቀደበት ቀን' : 'Approved At',
                      value: viewRequest.approvedAt ? new Date(viewRequest.approvedAt).toLocaleString() : '—',
                      mono: true,
                      hidden: !isStoreAdmin && !canApprove
                    },
                    {
                      label: isAmharic ? 'ውድቅ የተደረገበት ምክንያት' : 'Rejection Reason',
                      value: viewRequest.rejectionReason || '—',
                      span: 2,
                      hidden: !viewRequest.rejectionReason
                    }
                  ]
                }
              ]
            : []
        }
      />
    </div>
  );
}
