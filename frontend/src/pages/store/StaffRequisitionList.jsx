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
  Paperclip
} from 'lucide-react';
import storeRequestService from '../../services/storeRequestService';
import inventoryService from '../../services/inventoryService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

export default function StaffRequisitionList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [requests, setRequests] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [jobOrders, setJobOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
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
    items: [{ stockItemId: '', requestedQuantity: 1, purpose: '', notes: '' }]
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter) params.approvalStatus = statusFilter;
      if (typeFilter) params.requestType = typeFilter;

      const [reqRes, itemsRes, whRes, joRes] = await Promise.allSettled([
        storeRequestService.getStaffRequests(params),
        inventoryService.getStockItems({ limit: 200 }),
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

  const handleApprove = async (id) => {
    try {
      setSaving(true);
      await storeRequestService.approveStaffRequest(id);
      setSuccessMsg('Requisition approved successfully! Items can now be issued via SIV.');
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
      items: [...prev.items, { stockItemId: '', requestedQuantity: 1, purpose: '', notes: '' }]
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

      if (formData.requestType === 'workshop' && !formData.jobOrderId) {
        setErrorMsg('Job Order is required for workshop requisitions.');
        setSaving(false);
        return;
      }

      if (!formData.items.length || !formData.items[0].stockItemId) {
        setErrorMsg('Please select at least one stock item');
        setSaving(false);
        return;
      }

      const formattedItems = formData.items.map((it) => {
        const requestedQty = Number(it.requestedQuantity) || 1;
        const multiplier = Number(it.multiplier) || 1;
        return {
          ...it,
          requestedQuantity: requestedQty,
          requestedTotalQuantity: Number((requestedQty * multiplier).toFixed(4))
        };
      });

      await storeRequestService.createStaffRequest({
        ...formData,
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
        <div className="w-full sm:w-48">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
          >
            <option value="">{isAmharic ? 'ሁሉም ይሁንታዎች (All Status)' : 'All Approval Statuses'}</option>
            <option value="pending">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="w-full sm:w-48">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
          >
            <option value="">{isAmharic ? 'ሁሉም አይነቶች (All Types)' : 'All Request Types'}</option>
            <option value="workshop">Workshop / Production</option>
            <option value="office">Office &amp; Admin</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">Loading requisitions...</div>
        ) : requests.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            No material requisitions found. Click "New Requisition" to request items.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">Request Code</th>
                  <th className="pb-3">Requested By &amp; Purpose</th>
                  <th className="pb-3">Type</th>
                  <th className="pb-3">Items Requested</th>
                  <th className="pb-3">Approval</th>
                  <th className="pb-3">Issuance</th>
                  <th className="pb-3 text-right pr-1">Store Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {requests.map((r) => {
                  const isPending = r.approvalStatus === 'pending';
                  const isApproved = r.approvalStatus === 'approved';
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
                          <div key={idx} className="text-[11px] flex items-center gap-1">
                            <span className="font-semibold">{it.stockItemId?.name || 'Item'}:</span>
                            <span className="font-mono text-[#00ced1] font-bold">
                              {it.quantity} {it.stockItemId?.unit || 'unit'}
                            </span>
                          </div>
                        ))}
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                            isPending
                              ? 'bg-amber-500/15 text-amber-500'
                              : isApproved
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {r.approvalStatus}
                        </span>
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-mono ${
                            isIssued
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : r.issuedStatus === 'partially_issued'
                              ? 'bg-sky-500/10 text-sky-400'
                              : 'bg-slate-500/10 text-slate-400'
                          }`}
                        >
                          {r.issuedStatus || 'not_issued'}
                        </span>
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEvidence(r)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Attachments & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>

                          {isPending && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprove(r._id)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] transition-colors cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => openRejectModal(r._id)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-bold text-[11px] transition-colors cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {isApproved && !isIssued && (
                            <span className="text-[11px] text-emerald-400 font-semibold">Ready for SIV</span>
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
      </div>

      {/* Modal: New Requisition */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-[#00ced1]" />
                <span>Submit Staff Material Requisition</span>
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
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Request Type *</label>
                  <select
                    value={formData.requestType}
                    onChange={(e) => setFormData({ ...formData, requestType: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    <option value="workshop">Workshop / Production</option>
                    <option value="office">Office / Administrative</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Job Order {formData.requestType === 'workshop' && '*'}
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
                    required={formData.requestType === 'workshop'}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    <option value="">{formData.requestType === 'workshop' ? 'Select Job Order...' : 'N/A (Office)'}</option>
                    {jobOrders.map((jo) => (
                      <option key={jo._id} value={jo._id}>
                        {jo.jobOrderNumber} - {jo.projectTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Warehouse</label>
                  <select
                    value={formData.warehouseId}
                    onChange={(e) => setFormData({ ...formData, warehouseId: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
                  >
                    <option value="">Default Central Store</option>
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
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Required Date</label>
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
                    Is Supplemental Requisition (Extra materials for job order)
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Purpose / Project Remarks *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Urgent production run for Commercial Bank billboard letters"
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  General Notes
                </label>
                <input
                  type="text"
                  placeholder="Additional specifications or handling notes..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Items Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Requested Items</span>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-xs text-[#00ced1] hover:underline font-bold"
                  >
                    + Add Another Item
                  </button>
                </div>

                {formData.items.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <select
                          value={row.stockItemId}
                          onChange={(e) => handleItemRowChange(idx, 'stockItemId', e.target.value)}
                          className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                        >
                          <option value="">Select Stock Item...</option>
                          {stockItems.map((it) => (
                            <option key={it._id} value={it._id}>
                              {it.name} ({it.code}) - {it.unit}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-28">
                        <input
                          type="number"
                          min="0.001"
                          step="any"
                          placeholder="Qty"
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

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Item specific purpose (optional)..."
                        value={row.purpose || ''}
                        onChange={(e) => handleItemRowChange(idx, 'purpose', e.target.value)}
                        className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-[11px] text-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="Item notes / specs..."
                        value={row.notes || ''}
                        onChange={(e) => handleItemRowChange(idx, 'notes', e.target.value)}
                        className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-[11px] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold hover:opacity-95 shadow-md shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Submitting...' : 'Submit Requisition'}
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
            <h3 className="text-base font-bold text-rose-500">Reject Staff Requisition</h3>
            <p className="text-slate-500">Please provide a reason for rejecting this material requisition:</p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Insufficient warehouse stock; item reserved for ongoing project..."
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
            />
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Rejecting...' : 'Confirm Rejection'}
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
    </div>
  );
}
