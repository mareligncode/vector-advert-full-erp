import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Scale,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Award,
  FileText,
  Building2,
  ExternalLink,
  Paperclip,
  Eye
} from 'lucide-react';
import procurementService from '../../services/procurementService';
import supplierCreditService from '../../services/supplierCreditService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import SearchableSelect from '../../components/common/SearchableSelect';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

export default function VendorComparisonList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canApprove = hasAnyRole(user, MANAGEMENT_ROLES);
  const canManageComparisons = hasAnyRole(user, [ROLES.PURCHASING, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);

  const [comparisons, setComparisons] = useState([]);
  const [viewComparison, setViewComparison] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [approvedPRs, setApprovedPRs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [approveModal, setApproveModal] = useState({
    isOpen: false,
    vpc: null,
    selectedSupplierId: '',
    selectionReason: ''
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'VendorPriceComparison',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (vpc) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'VendorPriceComparison',
      entityId: vpc._id,
      entityTitle: `VPC ${vpc.comparisonCode} (PR: ${vpc.purchaseRequestId?.requestCode || 'Requisition'})`
    });
  };

  // Form State for 3-way proforma comparison
  const [formData, setFormData] = useState({
    purchaseRequestId: '',
    selectedSupplierId: '',
    selectionReason: '',
    quotes: [
      { supplierId: '', quotedUnitPrice: 0, quotedTotal: 0, deliveryDays: 3, paymentTerms: 'Credit - 30 days' },
      { supplierId: '', quotedUnitPrice: 0, quotedTotal: 0, deliveryDays: 5, paymentTerms: 'Cash on delivery' }
    ]
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [vpcRes, supRes, prRes] = await Promise.allSettled([
        procurementService.getVendorPriceComparisons(),
        supplierCreditService.getSuppliers(),
        procurementService.getPurchaseRequests({ approvalStatus: 'approved' })
      ]);

      if (vpcRes.status === 'fulfilled') setComparisons(vpcRes.value.data || []);
      if (supRes.status === 'fulfilled') setSuppliers(supRes.value.data || []);
      if (prRes.status === 'fulfilled') {
        const prList = prRes.value.data || [];
        setApprovedPRs(prList);
        if (prList.length > 0 && !formData.purchaseRequestId) {
          setFormData((prev) => ({ ...prev, purchaseRequestId: prList[0]._id }));
        }
      }
    } catch (err) {
      console.error('Error fetching comparisons:', err);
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
    paginatedItems: paginatedComparisons,
    totalItems: totalComparisons
  } = useSearchPagination(comparisons, {
    searchExtractor: (vpc) =>
      [
        vpc.comparisonCode,
        vpc.purchaseRequestId?.requestCode,
        vpc.purchaseRequestId?.purpose,
        vpc.selectedSupplierId?.name,
        vpc.approvalStatus,
        vpc.selectionReason,
        ...(vpc.quotes || []).map((q) => q.supplierId?.name || '')
      ].join(' ')
  });

  const openApproveModal = (vpc) => {
    const quotes = vpc.quotes || [];
    const existingSelected = vpc.selectedSupplierId?._id || vpc.selectedSupplierId || '';
    let defaultSupplierId = existingSelected;
    if (!defaultSupplierId && quotes.length > 0) {
      const lowestQuote = quotes.reduce((min, q) =>
        Number(q.totalAmount ?? q.quotedTotal ?? 0) < Number(min.totalAmount ?? min.quotedTotal ?? 0) ? q : min
      , quotes[0]);
      defaultSupplierId = lowestQuote?.supplierId?._id || lowestQuote?.supplierId || '';
    }
    setErrorMsg('');
    setApproveModal({
      isOpen: true,
      vpc,
      selectedSupplierId: String(defaultSupplierId || ''),
      selectionReason: vpc.selectionReason || ''
    });
  };

  const handleApproveComparison = async (e) => {
    e.preventDefault();
    if (!approveModal.vpc || !approveModal.selectedSupplierId) {
      setErrorMsg(isAmharic ? 'እባክዎ አሸናፊ አቅራቢ ይምረጡ።' : 'Please select a winning supplier.');
      return;
    }
    try {
      setSaving(true);
      setErrorMsg('');
      await procurementService.approveVendorPriceComparison(approveModal.vpc._id, {
        selectedSupplierId: approveModal.selectedSupplierId,
        selectionReason:
          approveModal.selectionReason.trim() ||
          'Approved as winning competitive bid meeting required quality specifications'
      });
      setSuccessMsg(
        isAmharic
          ? 'ማወዳደሪያው ፀድቋል እና አሸናፊ አቅራቢ ተመርጧል! PO ለመፍጠር ዝግጁ ነው።'
          : 'Comparison approved and winning vendor selected! Ready to generate PO.'
      );
      setApproveModal({ isOpen: false, vpc: null, selectedSupplierId: '', selectionReason: '' });
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to approve comparison');
    } finally {
      setSaving(false);
    }
  };

  const handleAddQuoteRow = () => {
    setFormData((prev) => ({
      ...prev,
      quotes: [
        ...prev.quotes,
        { supplierId: '', quotedUnitPrice: 0, quotedTotal: 0, deliveryDays: 3, paymentTerms: 'Credit - 30 days' }
      ]
    }));
  };

  const handleRemoveQuoteRow = (idx) => {
    setFormData((prev) => {
      if (prev.quotes.length <= 2) return prev;
      return {
        ...prev,
        quotes: prev.quotes.filter((_, i) => i !== idx)
      };
    });
  };

  const handleQuoteChange = (idx, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.quotes];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...prev, quotes: updated };
    });
  };

  const handleCreateComparison = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      const validQuotes = formData.quotes.filter((q) => q.supplierId);
      if (validQuotes.length < 2) {
        setErrorMsg('Please include at least 2 vendor quotations for comparison');
        setSaving(false);
        return;
      }

      const formattedQuotes = validQuotes.map((q) => ({
        ...q,
        totalAmount: Number(q.quotedTotal) || 0,
        deliveryTime: q.deliveryDays !== undefined && q.deliveryDays !== '' ? String(q.deliveryDays) : ''
      }));

      await procurementService.createVendorPriceComparison({
        ...formData,
        selectedSupplierId: formData.selectedSupplierId || null,
        quotes: formattedQuotes,
        suppliers: formattedQuotes.map((q) => q.supplierId)
      });

      setSuccessMsg('Vendor quotation comparison sheet registered!');
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save comparison');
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
            <Scale className="w-7 h-7 text-purple-400" />
            <span>{isAmharic ? 'የዋጋ ማወዳደሪያ ሰነዶች (3-Proforma Comparison)' : 'Vendor Price & Proforma Comparisons'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Perform structured 3-way vendor proforma comparisons, evaluate payment terms, and select the winning supplier.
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

          {canManageComparisons && (
            <button
              type="button"
              onClick={() => {
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-bold text-xs hover:opacity-95 shadow-md shadow-purple-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{isAmharic ? 'አዲስ የዋጋ ማወዳደሪያ' : 'New Quotation Comparison'}</span>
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
          placeholder={isAmharic ? 'በኮድ፣ PR ወይም አቅራቢ ፈልግ...' : 'Search by comparison code, PR, supplier, or status...'}
        />
      </div>

      {/* Comparisons Grid / List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {loading ? (
          <div className="col-span-2 py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የዋጋ ማወዳደሪያ ሰነዶች በመጫን ላይ...' : 'Loading quotation comparison sheets...'}
          </div>
        ) : totalComparisons === 0 ? (
          <div className="col-span-2 py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም የዋጋ ማወዳደሪያ አልተመዘገበም። ለመጀመር "አዲስ የዋጋ ማወዳደሪያ" የሚለውን ይጫኑ።'
              : 'No quotation comparison sheets recorded. Click "New Quotation Comparison" to create a 3-way evaluation.'}
          </div>
        ) : (
          paginatedComparisons.map((vpc) => {
            const isApproved = vpc.approvalStatus === 'approved';

            return (
              <div
                key={vpc._id}
                className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#00ced1] block">{vpc.comparisonCode}</span>
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      PR: {vpc.purchaseRequestId?.requestCode || 'Requisition'}
                    </span>
                    <span className="text-[11px] text-slate-400 block">{vpc.purchaseRequestId?.purpose}</span>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                      isApproved ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-500'
                    }`}
                  >
                    {vpc.approvalStatus}
                  </span>
                </div>

                {/* Compared Quotes Table */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 dark:bg-[#121c2e] text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="p-2">{isAmharic ? 'አቅራቢ / ፕሮፎርማ' : 'Vendor / Proforma'}</th>
                        <th className="p-2 text-right">{isAmharic ? 'ጠቅላላ ዋጋ' : 'Quoted Total'}</th>
                        <th className="p-2 text-right">{isAmharic ? 'የማቅረቢያ ቀናት' : 'Delivery Days'}</th>
                        <th className="p-2 text-right">{isAmharic ? 'የክፍያ ሁኔታ' : 'Terms'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {vpc.quotes?.map((q, idx) => {
                        const isSelected =
                          String(q.supplierId?._id || q.supplierId) === String(vpc.selectedSupplierId?._id || vpc.selectedSupplierId);

                        return (
                          <tr
                            key={idx}
                            className={
                              isSelected ? 'bg-emerald-500/10 font-bold text-emerald-400' : 'text-slate-700 dark:text-slate-300'
                            }
                          >
                            <td className="p-2 flex items-center gap-1.5">
                              {isSelected && <Award className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                              <span>{q.supplierId?.name || 'Vendor'}</span>
                            </td>
                            <td className="p-2 text-right font-mono">
                              ETB {Number(q.totalAmount ?? q.quotedTotal ?? 0).toLocaleString()}
                            </td>
                            <td className="p-2 text-right font-mono">
                              {q.deliveryTime || q.deliveryDays || '—'} days
                            </td>
                            <td className="p-2 text-right text-[11px] text-slate-500">{q.paymentTerms || 'Credit'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Winning Justification & Actions */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Justification: </span>
                    {vpc.selectionReason || 'Awaiting selection justification'}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewComparison(vpc)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                      title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEvidence(vpc)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                      title="Proformas & Notes"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                    </button>

                    {!isApproved && canApprove && vpc.quotes?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => openApproveModal(vpc)}
                        disabled={saving}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors shrink-0 cursor-pointer"
                      >
                        {isAmharic ? 'ምረጥና አጽድቅ' : 'Approve & Select'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {!loading && (
        <TablePagination
          totalItems={totalComparisons}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={setRowsPerPage}
        />
      )}

      {/* Modal: New Comparison */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Scale className="w-5 h-5 text-purple-400" />
                <span>Create 3-Proforma Quotation Comparison</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateComparison} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Target Purchase Request *</label>
                <select
                  required
                  value={formData.purchaseRequestId}
                  onChange={(e) => setFormData({ ...formData, purchaseRequestId: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {approvedPRs.map((pr) => (
                    <option key={pr._id} value={pr._id}>
                      {pr.requestCode} - {pr.purpose} ({pr.items?.length || 1} items)
                    </option>
                  ))}
                </select>
              </div>

              {/* Vendor Quotes Rows */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Vendor Quotations (At least 2 proformas required)
                  </span>
                  <button
                    type="button"
                    onClick={handleAddQuoteRow}
                    className="text-xs text-purple-400 hover:underline font-bold"
                  >
                    + Add Vendor Proforma
                  </button>
                </div>

                {formData.quotes.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-slate-700 dark:text-slate-300">Vendor Proforma #{idx + 1}</div>
                      {formData.quotes.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveQuoteRow(idx)}
                          className="text-[11px] font-semibold text-rose-500 hover:text-rose-400 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Supplier</label>
                        <SearchableSelect
                          required
                          value={q.supplierId}
                          onChange={(val) => handleQuoteChange(idx, 'supplierId', val)}
                          placeholder="Select Supplier..."
                          searchPlaceholder="Search supplier by name or code..."
                          options={suppliers.map((s) => ({
                            value: s._id,
                            label: `${s.name} (${s.code})`,
                            searchText: `${s.name} ${s.code} ${s.phone || ''}`
                          }))}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Quoted Total Amount (ETB)</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={q.quotedTotal}
                          onChange={(e) => handleQuoteChange(idx, 'quotedTotal', e.target.value)}
                          className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Delivery Time (Days)</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={q.deliveryDays}
                          onChange={(e) => handleQuoteChange(idx, 'deliveryDays', e.target.value)}
                          className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Payment Terms</label>
                        <input
                          type="text"
                          value={q.paymentTerms}
                          onChange={(e) => handleQuoteChange(idx, 'paymentTerms', e.target.value)}
                          className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block font-semibold mb-1">Recommended Winning Supplier Justification</label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Supplier offered lowest price with 30 days credit terms and immediate delivery..."
                  value={formData.selectionReason}
                  onChange={(e) => setFormData({ ...formData, selectionReason: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 resize-none"
                />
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
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Register Quotation Sheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal: Approve & Select Winning Supplier */}
      {approveModal.isOpen && approveModal.vpc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-400" />
                <span>
                  {isAmharic ? 'አሸናፊ አቅራቢ ምረጥና አጽድቅ' : 'Select Winning Vendor & Approve'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() =>
                  setApproveModal({ isOpen: false, vpc: null, selectedSupplierId: '', selectionReason: '' })
                }
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApproveComparison} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800">
                <span className="font-mono font-bold text-[#00ced1] block">
                  {approveModal.vpc.comparisonCode}
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  PR: {approveModal.vpc.purchaseRequestId?.requestCode || 'Requisition'} —{' '}
                  {approveModal.vpc.purchaseRequestId?.purpose || ''}
                </span>
              </div>

              <div className="space-y-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300">
                  {isAmharic ? 'አሸናፊ አቅራቢ ይምረጡ *' : 'Choose Winning Supplier *'}
                </label>

                {(() => {
                  const quotes = approveModal.vpc.quotes || [];
                  const minTotal = quotes.length
                    ? Math.min(...quotes.map((q) => Number(q.totalAmount ?? q.quotedTotal ?? 0)))
                    : 0;
                  const recommendedId = String(
                    approveModal.vpc.selectedSupplierId?._id || approveModal.vpc.selectedSupplierId || ''
                  );

                  return quotes.map((q, idx) => {
                    const supId = String(q.supplierId?._id || q.supplierId || '');
                    const supName = q.supplierId?.name || `Vendor #${idx + 1}`;
                    const isChecked = approveModal.selectedSupplierId === supId;
                    const quoteTotal = Number(q.totalAmount ?? q.quotedTotal ?? 0);
                    const isLowest = quoteTotal === minTotal;
                    const isRecommended = recommendedId && recommendedId === supId;

                    return (
                      <label
                        key={`${supId}-${idx}`}
                        className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
                            : 'bg-slate-50 dark:bg-[#121c2e] border-slate-200 dark:border-slate-800 hover:border-[#00ced1]/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="winningSupplier"
                          value={supId}
                          checked={isChecked}
                          onChange={() =>
                            setApproveModal((prev) => ({ ...prev, selectedSupplierId: supId }))
                          }
                          className="mt-1 accent-emerald-500"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm">{supName}</span>
                            {isLowest && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400">
                                {isAmharic ? 'ዝቅተኛ ዋጋ' : 'Lowest Price'}
                              </span>
                            )}
                            {isRecommended && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-400">
                                {isAmharic ? 'የቀረበ ምርጫ' : 'Recommended'}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                              ETB {quoteTotal.toLocaleString()}
                            </span>
                            <span>{q.deliveryTime || q.deliveryDays || '—'} {isAmharic ? 'ቀናት' : 'days'}</span>
                            <span>{q.paymentTerms || 'Credit'}</span>
                          </div>
                        </div>
                      </label>
                    );
                  });
                })()}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAmharic ? 'የምርጫ ምክንያት' : 'Selection Reason / Justification'}
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder={
                    isAmharic
                      ? 'ለምሳሌ፡ ዝቅተኛ ዋጋ፣ ፈጣን ማቅረቢያ ወይም የተሻለ የክፍያ ሁኔታ...'
                      : 'e.g. Best balance of price, delivery lead time, and credit terms...'
                  }
                  value={approveModal.selectionReason}
                  onChange={(e) =>
                    setApproveModal((prev) => ({ ...prev, selectionReason: e.target.value }))
                  }
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 resize-none"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setApproveModal({ isOpen: false, vpc: null, selectedSupplierId: '', selectionReason: '' })
                  }
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving || !approveModal.selectedSupplierId}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? isAmharic
                      ? 'በማጽደቅ ላይ...'
                      : 'Approving...'
                    : isAmharic
                    ? 'አጽድቅና ምረጥ'
                    : 'Confirm Approval'}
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
        isOpen={Boolean(viewComparison)}
        onClose={() => setViewComparison(null)}
        icon={Scale}
        title={viewComparison?.comparisonCode || 'Quotation Comparison'}
        subtitle={
          viewComparison
            ? `PR: ${viewComparison.purchaseRequestId?.requestCode || 'Requisition'} • ${new Date(viewComparison.createdAt).toLocaleString()}`
            : ''
        }
        badge={
          viewComparison
            ? {
                label: viewComparison.approvalStatus,
                className:
                  viewComparison.approvalStatus === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-amber-500/15 text-amber-500'
              }
            : null
        }
        sections={
          viewComparison
            ? [
                {
                  title: isAmharic ? 'የማወዳደሪያ መረጃ' : 'Comparison Summary',
                  fields: [
                    { label: isAmharic ? 'የማወዳደሪያ ኮድ' : 'Comparison Code', value: viewComparison.comparisonCode, mono: true },
                    { label: isAmharic ? 'የPR ኮድ' : 'Purchase Request', value: viewComparison.purchaseRequestId?.requestCode || '—', mono: true },
                    { label: isAmharic ? 'የPR ዓላማ' : 'Purpose', value: viewComparison.purchaseRequestId?.purpose || '—', span: 2 },
                    { label: isAmharic ? 'የተመረጠ አቅራቢ' : 'Selected Vendor', value: viewComparison.selectedSupplierId?.name || 'Pending Selection', bold: true },
                    { label: isAmharic ? 'የይሁንታ ሁኔታ' : 'Approval Status', value: viewComparison.approvalStatus, bold: true },
                    { label: isAmharic ? 'የምርጫ ምክንያት' : 'Selection Justification', value: viewComparison.selectionReason || '—', span: 2 }
                  ]
                },
                {
                  title: isAmharic ? 'የተወዳደሩ ዋጋዎች' : 'Compared Supplier Quotes',
                  type: 'table',
                  columns: [
                    { key: 'vendor', label: isAmharic ? 'አቅራቢ' : 'Supplier' },
                    ...(canViewFinancials ? [{ key: 'total', label: isAmharic ? 'ጠቅላላ ዋጋ' : 'Quoted Total', align: 'right', mono: true, bold: true }] : []),
                    { key: 'days', label: isAmharic ? 'የማቅረቢያ ቀናት' : 'Delivery Days', align: 'right', mono: true },
                    { key: 'terms', label: isAmharic ? 'የክፍያ ሁኔታ' : 'Payment Terms' },
                    { key: 'selected', label: isAmharic ? 'ውጤት' : 'Status' }
                  ],
                  rows: (viewComparison.quotes || []).map((q) => {
                    const isSelected =
                      String(q.supplierId?._id || q.supplierId) ===
                      String(viewComparison.selectedSupplierId?._id || viewComparison.selectedSupplierId);
                    return {
                      _highlight: isSelected,
                      vendor: q.supplierId?.name || 'Vendor',
                      total: `ETB ${Number(q.totalAmount ?? q.quotedTotal ?? 0).toLocaleString()}`,
                      days: `${q.deliveryTime || q.deliveryDays || '—'} days`,
                      terms: q.paymentTerms || 'Credit',
                      selected: isSelected ? 'Winner' : 'Quoted'
                    };
                  })
                }
              ]
            : []
        }
      />
    </div>
  );
}
