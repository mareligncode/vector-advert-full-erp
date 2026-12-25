import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PackageCheck,
  Search,
  Filter,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  XCircle,
  FileText,
  Warehouse,
  Boxes,
  ArrowRight,
  ShieldCheck,
  X,
  Paperclip,
  Trash2,
  Eye
} from 'lucide-react';
import grvService from '../../services/grvService';
import inventoryService from '../../services/inventoryService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MANAGEMENT_ROLES, FINANCIAL_VIEW_ROLES, ROLES } from '../../utils/rbac';

export default function StoreGRVAcceptanceList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canInspectGRV = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);
  const canDelete = hasAnyRole(user, MANAGEMENT_ROLES);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.STOREKEEPER]);

  const [grvs, setGrvs] = useState([]);
  const [viewGrv, setViewGrv] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [rejectModal, setRejectModal] = useState({
    isOpen: false,
    grvId: null,
    grvCode: '',
    reason: ''
  });
  const [selectedGrv, setSelectedGrv] = useState(null);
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

  // Acceptance form state
  const [acceptForm, setAcceptForm] = useState({
    storeKeeperComment: '',
    deliveryStatus: 'fully_delivered',
    deliveryStatusRemarks: '',
    items: []
  });

  const fetchGrvs = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter) params.status = statusFilter;
      const [grvRes, locRes] = await Promise.allSettled([
        grvService.getGRVs(params),
        inventoryService.getLocations()
      ]);

      if (grvRes.status === 'fulfilled') setGrvs(grvRes.value.data || []);
      if (locRes.status === 'fulfilled') setLocations(locRes.value.data || []);
    } catch (err) {
      console.error('Error fetching GRVs:', err);
      setErrorMsg('Failed to load incoming GRVs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGrvs();
  }, [statusFilter]);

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
    searchExtractor: (grv) =>
      [
        grv.grvCode,
        grv.storeGrvNumber,
        grv.supplierId?.name,
        grv.supplierInvoiceNumber,
        grv.deliveryNoteNumber,
        grv.warehouseId?.name,
        grv.status,
        ...(grv.items || []).map((it) => it.itemName || it.stockItemId?.name || '')
      ].join(' ')
  });

  const openInspectModal = (grv) => {
    setSelectedGrv(grv);
    setAcceptForm({
      storeKeeperComment: 'Received in good condition, inspected, and verified against supplier invoice.',
      deliveryStatus: grv.deliveryStatus || 'fully_delivered',
      deliveryStatusRemarks: '',
      items:
        grv.items?.map((it, idx) => ({
          _id: it._id,
          index: idx,
          stockItemId: it.stockItemId?._id || it.stockItemId,
          acceptedQuantity: it.receivedQuantity ?? it.quantity ?? 1,
          targetLocationId: it.targetLocationId?._id || it.targetLocationId || '',
          remarks: 'Inspected OK'
        })) || []
    });
    setErrorMsg('');
    setSuccessMsg('');
    setInspectModalOpen(true);
  };

  const handleConfirmAcceptance = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      await grvService.acceptGRVByStoreKeeper(selectedGrv._id, acceptForm);
      setSuccessMsg(`GRV ${selectedGrv.grvCode} accepted! Stock balances and MAC updated.`);
      setInspectModalOpen(false);
      fetchGrvs();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to accept GRV');
    } finally {
      setSaving(false);
    }
  };

  const openRejectModal = (grv) => {
    setRejectModal({
      isOpen: true,
      grvId: grv._id,
      grvCode: grv.grvCode,
      reason: ''
    });
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    const reason = rejectModal.reason.trim();
    if (!reason) return;
    try {
      setSaving(true);
      await grvService.rejectGRVByStoreKeeper(rejectModal.grvId, { rejectionReason: reason });
      setSuccessMsg('GRV rejected.');
      setRejectModal({ isOpen: false, grvId: null, grvCode: '', reason: '' });
      fetchGrvs();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to reject GRV');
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
            <PackageCheck className="w-7 h-7 text-emerald-400" />
            <span>{isAmharic ? 'ገቢ እቃዎች ፍተሻና ማረጋገጫ (Store GRV Acceptance)' : 'Store GRV Inspection & Acceptance'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Physical inspection gate: Review vendor shipments generated by Purchaser before accepting them into stock balances.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchGrvs}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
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

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setStatusFilter(''); setPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === ''
                ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                : 'bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {isAmharic ? 'ሁሉም GRVዎች' : 'All GRVs'}
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('pending_store_acceptance'); setPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'pending_store_acceptance'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'bg-white dark:bg-[#0e1626] text-amber-500 border border-amber-500/30'
            }`}
          >
            {isAmharic ? 'ፍተሻ የሚጠብቁ' : 'Pending Storekeeper Acceptance'}
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('accepted'); setPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'accepted'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'bg-white dark:bg-[#0e1626] text-emerald-400 border border-emerald-500/30'
            }`}
          >
            {isAmharic ? 'ተቀባይነት ያገኙና ወደ መጋዘን የገቡ' : 'Accepted & Stocked'}
          </button>
        </div>
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAmharic ? 'በGRV ኮድ፣ አቅራቢ ወይም ደረሰኝ ፈልግ...' : 'Search by GRV code, supplier, invoice, or item...'}
          className="w-full sm:max-w-xs"
        />
      </div>

      {/* GRV Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'ገቢ ዕቃ ሰነዶች (GRV) በመጫን ላይ...' : 'Loading incoming Goods Received Vouchers...'}
          </div>
        ) : totalGrvs === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic ? 'ከዚህ ማጣሪያ ጋር የሚዛመድ GRV አልተገኘም።' : 'No Goods Received Vouchers matching this status filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የGRV ኮድ' : 'GRV Code'}</th>
                  <th className="pb-3">{isAmharic ? 'አቅራቢና ደረሰኝ' : 'Supplier & Invoices'}</th>
                  <th className="pb-3">{isAmharic ? 'መድረሻ መጋዘን' : 'Destination Warehouse'}</th>
                  <th className="pb-3">{isAmharic ? 'የገቡ ዕቃዎች' : 'Delivered Items'}</th>
                  <th className="pb-3">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'የመጋዘን ኃላፊ ተግባር' : 'Storekeeper Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedGrvs.map((grv) => {
                  const isPending = grv.status === 'pending_store_acceptance';
                  const isAccepted = grv.status === 'accepted';

                  return (
                    <tr key={grv._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                        {grv.grvCode}
                        {grv.storeGrvNumber && (
                          <span className="block text-[10px] text-emerald-400 font-normal">
                            Store #: {grv.storeGrvNumber}
                          </span>
                        )}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {new Date(grv.receivedDate || grv.createdAt).toLocaleDateString()}
                        </span>
                      </td>

                      <td className="py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {grv.supplierId?.name || 'Vendor'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Invoice: {grv.supplierInvoiceNumber || 'N/A'} | Note: {grv.deliveryNoteNumber || 'N/A'}
                        </div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300 font-medium">
                        {grv.warehouseId?.name || 'Main Warehouse'}
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {grv.items?.map((it, idx) => (
                          <div key={idx} className="text-[11px] flex items-center gap-1 font-mono">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {it.itemName || it.stockItemId?.name || 'Item'}:
                            </span>
                            <span className="text-[#00ced1] font-bold">
                              {it.receivedQuantity || it.quantity} {it.unit}
                            </span>
                          </div>
                        ))}
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                            ['accepted', 'fully_accepted'].includes(grv.status)
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : grv.status === 'partially_accepted'
                              ? 'bg-sky-500/15 text-sky-400'
                              : isPending
                              ? 'bg-amber-500/15 text-amber-500'
                              : ['rejected', 'cancelled'].includes(grv.status)
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-slate-500/15 text-slate-400'
                          }`}
                        >
                          {grv.status?.replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewGrv(grv)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEvidence(grv)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Attachments & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>

                          {isPending && canInspectGRV && (
                            <>
                              <button
                                type="button"
                                onClick={() => openInspectModal(grv)}
                                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:opacity-95 font-bold text-xs shadow-sm cursor-pointer"
                              >
                                {isAmharic ? 'ፈትሽና ተቀበል' : 'Inspect & Accept'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openRejectModal(grv)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-bold text-xs cursor-pointer"
                              >
                                {isAmharic ? 'ውድቅ አድርግ' : 'Reject'}
                              </button>
                            </>
                          )}
                          {isAccepted && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isAmharic ? 'ወደ መጋዘን ገብቷል' : 'Stock Upserted'}</span>
                            </span>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(isAmharic ? `GRV "${grv.grvCode}" መሰረዝ ይፈልጋሉ?` : `Delete GRV "${grv.grvCode}"?`)) return;
                                await grvService.deleteGRV(grv._id);
                                fetchGrvs();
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
            totalItems={totalGrvs}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      {/* Inspection Modal */}
      {inspectModalOpen && selectedGrv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-emerald-400" />
                <span>
                  {isAmharic
                    ? `የመጋዘን አካላዊ ፍተሻና ርክክብ (${selectedGrv.grvCode})`
                    : `Physical Warehouse Inspection & Acceptance (${selectedGrv.grvCode})`}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setInspectModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmAcceptance} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-400 block text-[11px]">{isAmharic ? 'አቅራቢ:' : 'Supplier:'}</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {selectedGrv.supplierId?.name || (isAmharic ? 'አቅራቢ' : 'Vendor')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">{isAmharic ? 'መድረሻ መጋዘን:' : 'Destination Warehouse:'}</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {selectedGrv.warehouseId?.name || (isAmharic ? 'ዋና መጋዘን' : 'Main Warehouse')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">{isAmharic ? 'የአቅራቢ ደረሰኝ ቁጥር:' : 'Supplier Invoice #:'}</span>
                  <span className="font-mono text-slate-900 dark:text-white font-bold">
                    {selectedGrv.supplierInvoiceNumber || (isAmharic ? 'የለም' : 'None')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">{isAmharic ? 'ገዢ:' : 'Purchaser:'}</span>
                  <span className="text-slate-900 dark:text-white">
                    {selectedGrv.purchaserId?.email || (isAmharic ? 'ግዥ ክፍል' : 'Procurement')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የርክክብ ሁኔታ ማረጋገጫ' : 'Delivery Status Verification'}
                  </label>
                  <select
                    value={acceptForm.deliveryStatus}
                    onChange={(e) => setAcceptForm({ ...acceptForm, deliveryStatus: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="fully_delivered">{isAmharic ? 'ሙሉ በሙሉ የገባ (በጥሩ ሁኔታ)' : 'Fully Delivered (Good Condition)'}</option>
                    <option value="partially_delivered">{isAmharic ? 'በከፊል የገባ' : 'Partially Delivered'}</option>
                    <option value="damaged_goods">{isAmharic ? 'ጉዳት ያለባቸው ዕቃዎች ተገኝተዋል' : 'Damaged Goods Found'}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የመጋዘን ኃላፊ ፍተሻ አስተያየት *' : 'Storekeeper Inspection Remarks *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={acceptForm.storeKeeperComment}
                    onChange={(e) => setAcceptForm({ ...acceptForm, storeKeeperComment: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Items Acceptance Table */}
              <div className="space-y-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                  {isAmharic ? 'ዕቃዎቹን ያረጋግጡና የመደርደሪያ ቦታ ይመድቡ' : 'Verify Items & Assign Storage Shelf/Bin Location'}
                </span>
                {selectedGrv.items?.map((it, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white block">
                        {it.itemName || it.stockItemId?.name}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {isAmharic ? 'የገባ ብዛት:' : 'Delivered Qty:'} {it.receivedQuantity || it.quantity} {it.unit}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={acceptForm.items[idx]?.targetLocationId || ''}
                        onChange={(e) => {
                          const updated = [...acceptForm.items];
                          if (updated[idx]) updated[idx].targetLocationId = e.target.value;
                          setAcceptForm({ ...acceptForm, items: updated });
                        }}
                        className="p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-[11px]"
                      >
                        <option value="">{isAmharic ? 'ዋናው የመጋዘን ቦታ' : 'Default Warehouse Bin'}</option>
                        {locations.map((loc) => (
                          <option key={loc._id} value={loc._id}>
                            {loc.name} ({loc.aisle || 'Zone'}-{loc.shelf || '0'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setInspectModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold hover:opacity-95 shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? isAmharic
                      ? 'በማረጋገጥ ላይ...'
                      : 'Processing Acceptance...'
                    : isAmharic
                    ? 'ርክክብን አረጋግጥና ክምችት ጨምር'
                    : 'Confirm Store Acceptance & Update Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Reject GRV Modal */}
      {rejectModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'GRV ውድቅ ማድረጊያ' : `Reject GRV ${rejectModal.grvCode}`}
              </h2>
              <button
                type="button"
                onClick={() => setRejectModal({ isOpen: false, grvId: null, grvCode: '', reason: '' })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRejectSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {isAmharic ? 'የውድቅ ማድረጊያ ምክንያት' : 'Please enter rejection remarks / grounds for rejection:'}
                </label>
                <textarea
                  rows={3}
                  required
                  autoFocus
                  value={rejectModal.reason}
                  onChange={(e) => setRejectModal((prev) => ({ ...prev, reason: e.target.value }))}
                  placeholder={isAmharic ? 'ምክንያቱን እዚህ ይጻፉ...' : 'Enter rejection remarks...'}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectModal({ isOpen: false, grvId: null, grvCode: '', reason: '' })}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm cursor-pointer"
                >
                  {isAmharic ? 'ተወው' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving || !rejectModal.reason.trim()}
                  className="px-5 py-2 rounded-xl bg-rose-500 text-white font-bold text-sm hover:bg-rose-600 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Rejecting...') : (isAmharic ? 'ውድቅ አድርግ' : 'Confirm Reject')}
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
        icon={PackageCheck}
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
                  viewGrv.status === 'pending_store_acceptance'
                    ? 'bg-amber-500/15 text-amber-500'
                    : viewGrv.status === 'accepted'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-rose-500/15 text-rose-400'
              }
            : null
        }
        sections={
          viewGrv
            ? [
                {
                  title: isAmharic ? 'የገቢ ዕቃ ሰነድ መረጃ' : 'GRV & Supplier Information',
                  fields: [
                    { label: isAmharic ? 'የGRV ኮድ' : 'GRV Code', value: viewGrv.grvCode, mono: true },
                    { label: isAmharic ? 'የመጋዘን ቁጥር' : 'Store GRV #', value: viewGrv.storeGrvNumber || '—', mono: true },
                    { label: isAmharic ? 'አቅራቢ' : 'Supplier', value: viewGrv.supplierId?.name || 'Vendor', bold: true },
                    { label: isAmharic ? 'የግዥ ትዕዛዝ (PO)' : 'Purchase Order', value: viewGrv.purchaseOrderId?.purchaseOrderCode || 'Direct Delivery', mono: true },
                    { label: isAmharic ? 'የአቅራቢ ደረሰኝ' : 'Supplier Invoice #', value: viewGrv.supplierInvoiceNumber || 'N/A', mono: true },
                    { label: isAmharic ? 'የማድረሻ ማስታወሻ' : 'Delivery Note #', value: viewGrv.deliveryNoteNumber || 'N/A', mono: true },
                    { label: isAmharic ? 'መድረሻ መጋዘን' : 'Destination Warehouse', value: viewGrv.warehouseId?.name || 'Main Warehouse' },
                    { label: isAmharic ? 'ገዢ / ፈጻሚ' : 'Purchaser', value: viewGrv.purchaserId?.email || '—' },
                    { label: isAmharic ? 'ያረጋገጠው' : 'Accepted By', value: viewGrv.acceptedBy?.email || '—' },
                    { label: isAmharic ? 'የተቀበለበት ቀን' : 'Received Date', value: new Date(viewGrv.receivedDate || viewGrv.createdAt).toLocaleString(), mono: true }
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
                    { key: 'condition', label: isAmharic ? 'ሁኔታ' : 'Condition' }
                  ],
                  rows: (viewGrv.items || []).map((it) => {
                    const qty = it.receivedQuantity ?? it.quantity ?? 0;
                    const cost = it.unitCost ?? 0;
                    return {
                      name: it.itemName || it.stockItemId?.name || 'Item',
                      qty: `${qty} ${it.unit || it.stockItemId?.unit || ''}`,
                      unitCost: `ETB ${Number(cost).toFixed(2)}`,
                      totalCost: `ETB ${Number(it.totalCost || qty * cost).toLocaleString()}`,
                      condition: it.inspectionStatus || it.condition || 'good'
                    };
                  })
                },
                {
                  title: isAmharic ? 'ማስታወሻ' : 'Inspection Notes',
                  fields: [
                    { label: isAmharic ? 'ማስታወሻ' : 'Notes / Remarks', value: viewGrv.inspectionNotes || viewGrv.notes || viewGrv.remarks || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />
    </div>
  );
}
