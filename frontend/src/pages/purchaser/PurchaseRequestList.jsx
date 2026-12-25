import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileCheck2,
  Plus,
  Search,
  Filter,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Boxes,
  Check,
  Calendar,
  Sparkles,
  ArrowRight,
  Paperclip,
  Eye
} from 'lucide-react';
import procurementService from '../../services/procurementService';
import inventoryService, { STOCK_CATEGORIES, UNIT_TYPES } from '../../services/inventoryService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import SearchableSelect from '../../components/common/SearchableSelect';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

export default function PurchaseRequestList() {
  const { user } = useAuth();
  const canApprove = hasAnyRole(user, MANAGEMENT_ROLES);
  const canCreatePR = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const isManagement = hasAnyRole(user, MANAGEMENT_ROLES);

  const [requests, setRequests] = useState([]);
  const [viewPR, setViewPR] = useState(null);
  const [stockItems, setStockItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [rejectModal, setRejectModal] = useState({
    isOpen: false,
    prId: null,
    requestCode: '',
    reason: ''
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'PurchaseRequest',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (pr) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'PurchaseRequest',
      entityId: pr._id,
      entityTitle: `PR ${pr.requestCode} (${pr.purpose})`
    });
  };

  // Initial PR Form
  const initialForm = {
    purpose: '',
    requiredDate: new Date().toISOString().split('T')[0],
    requestType: 'workshop',
    notes: '',
    items: [
      {
        isNewItem: false,
        stockItemId: '',
        itemName: '',
        category: 'Printing Media',
        quantity: 1,
        unit: 'roll',
        baseUnit: 'meter',
        multiplierNumerator: 50,
        multiplierDenominator: 1,
        estimatedUnitCost: 1000
      }
    ]
  };
  const [formData, setFormData] = useState(initialForm);

  const fetchPRs = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter) params.approvalStatus = statusFilter;
      const [prRes, itemRes] = await Promise.allSettled([
        procurementService.getPurchaseRequests(params),
        inventoryService.getStockItems({ limit: 1000 })
      ]);

      if (prRes.status === 'fulfilled') setRequests(prRes.value.data || []);
      if (itemRes.status === 'fulfilled') setStockItems(itemRes.value.data || []);
    } catch (err) {
      console.error('Error fetching PRs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPRs();
  }, [statusFilter]);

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
    searchExtractor: (pr) =>
      [
        pr.requestCode,
        pr.purpose,
        pr.requestType,
        pr.approvalStatus,
        pr.procurementStatus,
        pr.requestedBy?.email,
        ...(pr.items || []).map((it) => it.itemName || it.stockItemId?.name || '')
      ].join(' ')
  });

  const handleApprove = async (id) => {
    try {
      setSaving(true);
      await procurementService.approvePurchaseRequest(id);
      setSuccessMsg('Purchase Request approved!');
      fetchPRs();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to approve PR');
    } finally {
      setSaving(false);
    }
  };

  const openRejectModal = (pr) => {
    setRejectModal({
      isOpen: true,
      prId: pr._id,
      requestCode: pr.requestCode,
      reason: ''
    });
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    const reason = rejectModal.reason.trim();
    if (!reason) return;
    try {
      setSaving(true);
      await procurementService.rejectPurchaseRequest(rejectModal.prId, { rejectionReason: reason });
      setSuccessMsg('Purchase Request rejected.');
      setRejectModal({ isOpen: false, prId: null, requestCode: '', reason: '' });
      fetchPRs();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to reject PR');
    } finally {
      setSaving(false);
    }
  };

  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          isNewItem: false,
          stockItemId: '',
          itemName: '',
          category: 'Printing Media',
          quantity: 1,
          unit: 'roll',
          baseUnit: 'meter',
          multiplierNumerator: 1,
          multiplierDenominator: 1,
          estimatedUnitCost: 100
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

  const handleItemChange = (idx, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[idx] = { ...updated[idx], [field]: value };

      // If user selected existing item, populate its details
      if (field === 'stockItemId') {
        const found = stockItems.find((s) => s._id === value);
        if (found) {
          updated[idx].itemName = found.name;
          updated[idx].category = found.category || 'Printing Media';
          updated[idx].unit = found.unit || 'pcs';
          updated[idx].baseUnit = found.baseUnit || 'pcs';
          updated[idx].multiplierNumerator = found.multiplierNumerator || 1;
          updated[idx].multiplierDenominator = found.multiplierDenominator || 1;
          updated[idx].estimatedUnitCost = found.unitCost || 0;
        }
      }

      return { ...prev, items: updated };
    });
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      if (!formData.items.length) {
        setErrorMsg('Please specify at least one requested item');
        setSaving(false);
        return;
      }

      // Calculate total multipliers & estimates
      const formattedItems = formData.items.map((it) => {
        const mult =
          it.multiplierDenominator && Number(it.multiplierDenominator) !== 0
            ? Number((Number(it.multiplierNumerator || 1) / Number(it.multiplierDenominator)).toFixed(4))
            : 1;
        const qty = Number(it.quantity) || 1;
        const totalQty = Number((qty * mult).toFixed(4));
        const unitCost = Number(it.estimatedUnitCost) || 0;
        const totalCost = Number((qty * unitCost).toFixed(2));

        return {
          ...it,
          multiplier: mult,
          totalQuantity: totalQty,
          estimatedUnitCost: unitCost,
          estimatedTotalCost: totalCost
        };
      });

      await procurementService.createPurchaseRequest({
        ...formData,
        items: formattedItems
      });

      setSuccessMsg('Purchase Request submitted for executive review!');
      setModalOpen(false);
      fetchPRs();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit Purchase Request');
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
            <FileCheck2 className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የግዥ ጥያቄዎች (Purchase Requests - PR)' : 'Purchase Requests (PR)'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የግዥ ሂደት፣ የአቅራቢዎች ዋጋ ማወዳደሪያ እና የግዥ ትዕዛዝ (PO) የሚያስፈልጋቸው የመምሪያዎች ዕቃ መጠየቂያዎች።'
              : 'Departmental material requisitions requiring commercial procurement, supplier comparisons, and PO issuance.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchPRs}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          {canCreatePR && (
            <button
              type="button"
              onClick={() => {
                setFormData(initialForm);
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{isAmharic ? 'አዲስ የግዥ ጥያቄ' : 'Create Purchase Request'}</span>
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

      {/* Filters & Search */}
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
            {isAmharic ? 'ሁሉም PRዎች' : 'All PRs'}
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('pending'); setPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'pending'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'bg-white dark:bg-[#0e1626] text-amber-500 border border-amber-500/30'
            }`}
          >
            {isAmharic ? 'የአመራር ይሁንታ የሚጠብቅ' : 'Pending Executive Approval'}
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('approved'); setPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'approved'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'bg-white dark:bg-[#0e1626] text-emerald-400 border border-emerald-500/30'
            }`}
          >
            {isAmharic ? 'የፀደቁና በግዥ ሂደት ላይ' : 'Approved & Sourcing'}
          </button>
        </div>
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAmharic ? 'በPR ኮድ፣ ዓላማ ወይም እቃ ፈልግ...' : 'Search by PR code, purpose, requester, or item...'}
          className="w-full sm:max-w-xs"
        />
      </div>

      {/* PR Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የግዥ ጥያቄዎች በመጫን ላይ...' : 'Loading purchase requests...'}
          </div>
        ) : totalRequests === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም የግዥ ጥያቄ አልተገኘም። ለመጀመር "አዲስ የግዥ ጥያቄ" የሚለውን ይጫኑ።'
              : 'No purchase requests found. Click "Create Purchase Request" to initiate procurement.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የPR ኮድ' : 'PR Code'}</th>
                  <th className="pb-3">{isAmharic ? 'ዓላማና ጠያቂ' : 'Purpose & Requester'}</th>
                  <th className="pb-3">{isAmharic ? 'አይነት' : 'Type'}</th>
                  <th className="pb-3">{isAmharic ? 'የተጠየቁ ዕቃዎች' : 'Items Requested'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ግምታዊ በጀት' : 'Est. Budget'}</th>
                  <th className="pb-3">{isAmharic ? 'የይሁንታ ሁኔታ' : 'Approval Status'}</th>
                  <th className="pb-3">{isAmharic ? 'የግዥ ደረጃ' : 'Procurement Stage'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ተግባር' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedRequests.map((pr) => {
                  const isPending = pr.approvalStatus === 'pending';
                  const isApproved = pr.approvalStatus === 'approved';

                  return (
                    <tr key={pr._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                        {pr.requestCode}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {new Date(pr.createdAt).toLocaleDateString()}
                        </span>
                      </td>

                      <td className="py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{pr.purpose}</div>
                        <div className="text-[11px] text-slate-500">{pr.requestedBy?.email || 'Officer'}</div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-400 capitalize">{pr.requestType}</td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {pr.items?.map((it, idx) => (
                          <div key={idx} className="text-[11px] flex items-center gap-1">
                            <span className="font-semibold">{it.itemName || it.stockItemId?.name}:</span>
                            <span className="font-mono text-[#00ced1] font-bold">
                              {it.quantity} {it.unit}
                            </span>
                          </div>
                        ))}
                      </td>

                      <td className="py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ETB {Number(pr.estimatedTotalCost || 0).toLocaleString()}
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
                          {pr.approvalStatus}
                        </span>
                      </td>

                      <td className="py-3.5">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500">
                          {pr.procurementStatus?.replace('_', ' ') || 'submitted'}
                        </span>
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewPR(pr)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEvidence(pr)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title="Attachments & Notes"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>

                          {isPending && canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprove(pr._id)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] cursor-pointer"
                              >
                                {isAmharic ? 'አጽድቅ' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openRejectModal(pr)}
                                disabled={saving}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-bold text-[11px] cursor-pointer"
                              >
                                {isAmharic ? 'ውድቅ አድርግ' : 'Reject'}
                              </button>
                            </>
                          )}
                          {isApproved && (
                            <span className="text-[11px] text-emerald-400 font-semibold">
                              {isAmharic ? 'ለገዢ ዝግጁ' : 'Ready for Buyer'}
                            </span>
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

      {/* Modal: Create PR */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#00ced1]" />
                <span>{isAmharic ? 'የግዥ ጥያቄ (PR) አቅርብ' : 'Submit Purchase Requisition (PR)'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Request Type</label>
                  <select
                    value={formData.requestType}
                    onChange={(e) => setFormData({ ...formData, requestType: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="workshop">Workshop / Production Materials</option>
                    <option value="office">Office &amp; IT Supplies</option>
                    <option value="capital_equipment">Capital Equipment / Machinery</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Required By Date</label>
                  <input
                    type="date"
                    value={formData.requiredDate}
                    onChange={(e) => setFormData({ ...formData, requiredDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Procurement Purpose / Justification *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Urgent replenishment of 50m outdoor vinyl for high-volume billboard order"
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Items Section */}
              <div className="space-y-3">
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
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-bold">
                        <input
                          type="checkbox"
                          checked={row.isNewItem}
                          onChange={(e) => handleItemChange(idx, 'isNewItem', e.target.checked)}
                          className="rounded text-[#00ced1]"
                        />
                        <span>Brand New Item (Not in Catalog Yet)</span>
                      </label>

                      {formData.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(idx)}
                          className="text-rose-400 hover:text-rose-300 cursor-pointer text-xs"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    {!row.isNewItem ? (
                      <div>
                        <SearchableSelect
                          required={!row.isNewItem}
                          value={row.stockItemId}
                          onChange={(val) => handleItemChange(idx, 'stockItemId', val)}
                          placeholder="Select Existing Stock Item..."
                          searchPlaceholder="Search item by name or code..."
                          options={stockItems.map((it) => ({
                            value: it._id,
                            label: `${it.name} (${it.code})`,
                            sublabel: `${Number(it.totalQuantityOnHand ?? it.initialQuantity ?? 0).toLocaleString()} ${it.unit} in stock`,
                            searchText: `${it.name} ${it.code} ${it.category || ''}`
                          }))}
                        />
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          required
                          placeholder="New Item Name (e.g. 10mm Matte Acrylic)"
                          value={row.itemName}
                          onChange={(e) => handleItemChange(idx, 'itemName', e.target.value)}
                          className="p-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                        />
                        <select
                          value={row.category}
                          onChange={(e) => handleItemChange(idx, 'category', e.target.value)}
                          className="p-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                        >
                          {STOCK_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Quantity</label>
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          required
                          value={row.quantity}
                          onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Unit</label>
                        <select
                          value={row.unit}
                          onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                        >
                          {UNIT_TYPES.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Base Multiplier</label>
                        <input
                          type="number"
                          step="any"
                          value={row.multiplierNumerator}
                          onChange={(e) => handleItemChange(idx, 'multiplierNumerator', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Est. Unit Cost (ETB)</label>
                        <input
                          type="number"
                          step="any"
                          value={row.estimatedUnitCost}
                          onChange={(e) => handleItemChange(idx, 'estimatedUnitCost', e.target.value)}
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
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold hover:opacity-95 shadow-md shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Submitting...' : 'Submit Purchase Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Reject Reason Modal */}
      {rejectModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'የግዥ ጥያቄ ውድቅ ማድረጊያ' : `Reject PR ${rejectModal.requestCode}`}
              </h2>
              <button
                type="button"
                onClick={() => setRejectModal({ isOpen: false, prId: null, requestCode: '', reason: '' })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRejectSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {isAmharic ? 'የውድቅ ማድረጊያ ምክንያት' : 'Please enter reason for PR rejection:'}
                </label>
                <textarea
                  rows={3}
                  required
                  autoFocus
                  value={rejectModal.reason}
                  onChange={(e) => setRejectModal((prev) => ({ ...prev, reason: e.target.value }))}
                  placeholder={isAmharic ? 'ምክንያቱን እዚህ ይጻፉ...' : 'Enter rejection reason...'}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectModal({ isOpen: false, prId: null, requestCode: '', reason: '' })}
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
        isOpen={Boolean(viewPR)}
        onClose={() => setViewPR(null)}
        icon={FileCheck2}
        title={viewPR?.requestCode || 'Purchase Request'}
        subtitle={viewPR ? `${viewPR.requestType || 'Procurement'} • ${new Date(viewPR.createdAt).toLocaleString()}` : ''}
        badge={
          viewPR
            ? {
                label: viewPR.approvalStatus,
                className:
                  viewPR.approvalStatus === 'pending'
                    ? 'bg-amber-500/15 text-amber-500'
                    : viewPR.approvalStatus === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-rose-500/15 text-rose-400'
              }
            : null
        }
        sections={
          viewPR
            ? [
                {
                  title: isAmharic ? 'የግዥ ጥያቄ መረጃ' : 'Purchase Request Details',
                  fields: [
                    { label: isAmharic ? 'የPR ኮድ' : 'PR Code', value: viewPR.requestCode, mono: true },
                    { label: isAmharic ? 'አይነት' : 'Request Type', value: viewPR.requestType, bold: true },
                    { label: isAmharic ? 'ጠያቂ' : 'Requested By', value: viewPR.requestedBy?.email || 'Officer' },
                    { label: isAmharic ? 'የግዥ ደረጃ' : 'Procurement Stage', value: viewPR.procurementStatus?.replace('_', ' ') || 'submitted', mono: true },
                    { label: isAmharic ? 'ዓላማ' : 'Purpose', value: viewPR.purpose || '—', span: 2 },
                    { label: isAmharic ? 'ግምታዊ በጀት' : 'Estimated Total Budget', value: `ETB ${Number(viewPR.estimatedTotalCost || 0).toLocaleString()}`, mono: true, bold: true, className: 'text-[#00ced1]', hidden: !canViewFinancials },
                    { label: isAmharic ? 'የሚያስፈልግበት ቀን' : 'Required By Date', value: viewPR.requiredByDate ? new Date(viewPR.requiredByDate).toLocaleDateString() : '—', mono: true }
                  ]
                },
                {
                  title: isAmharic ? 'የተጠየቁ ዕቃዎች' : 'Requested Line Items',
                  type: 'table',
                  columns: [
                    { key: 'name', label: isAmharic ? 'ዕቃ' : 'Item' },
                    { key: 'qty', label: isAmharic ? 'ብዛት' : 'Quantity', align: 'right', mono: true, bold: true },
                    ...(canViewFinancials
                      ? [
                          { key: 'unitCost', label: isAmharic ? 'ግምታዊ ዋጋ' : 'Est. Unit Cost', align: 'right', mono: true },
                          { key: 'totalCost', label: isAmharic ? 'ጠቅላላ' : 'Est. Total', align: 'right', mono: true, bold: true }
                        ]
                      : []),
                    { key: 'specs', label: isAmharic ? 'መግለጫ' : 'Specifications' }
                  ],
                  rows: (viewPR.items || []).map((it) => ({
                    name: it.itemName || it.stockItemId?.name || 'Item',
                    qty: `${it.quantity ?? 0} ${it.unit || ''}`,
                    unitCost: `ETB ${Number(it.estimatedUnitCost || 0).toLocaleString()}`,
                    totalCost: `ETB ${Number(it.estimatedTotalCost || (it.quantity || 0) * (it.estimatedUnitCost || 0)).toLocaleString()}`,
                    specs: it.specifications || it.notes || '—'
                  }))
                },
                {
                  title: isAmharic ? 'የይሁንታና ማስታወሻ' : 'Approval & Notes',
                  fields: [
                    { label: isAmharic ? 'ያጸደቀው / የገመገመው' : 'Reviewed By', value: viewPR.approvedBy?.email || viewPR.reviewedBy?.email || '—', hidden: !isManagement },
                    { label: isAmharic ? 'ውድቅ የተደረገበት ምክንያት' : 'Rejection Reason', value: viewPR.rejectionReason, span: 2, hidden: !viewPR.rejectionReason },
                    { label: isAmharic ? 'ማስታወሻ' : 'Notes', value: viewPR.notes || viewPR.remarks || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />
    </div>
  );
}
