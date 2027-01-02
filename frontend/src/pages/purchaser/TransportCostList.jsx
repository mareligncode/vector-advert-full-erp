import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Truck,
  Plus,
  Search,
  Download,
  Eye,
  Edit2,
  Trash2,
  MapPin,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Paperclip
} from 'lucide-react';
import purchaserExtrasService from '../../services/purchaserExtrasService';
import DetailViewModal from '../../components/common/DetailViewModal';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, ROLES } from '../../utils/rbac';

export default function TransportCostList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  // Purchaser can only create & read; CAO has full control (edit, delete)
  const canFullControl = hasAnyRole(user, [ROLES.CAO]);

  const [costs, setCosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCost, setEditingCost] = useState(null);
  const [viewCost, setViewCost] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const createEmptyForm = () => ({
    date: new Date().toISOString().split('T')[0],
    item: '',
    quantity: '',
    location: '',
    paymentAmount: '',
    description: ''
  });

  const [formData, setFormData] = useState(createEmptyForm());

  const fetchCosts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await purchaserExtrasService.getTransportCosts();
      setCosts(res.data || []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to load transport costs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCosts();
  }, [fetchCosts]);

  const filteredCosts = costs.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      c.item?.toLowerCase().includes(q) ||
      c.location?.toLowerCase().includes(q) ||
      c.description?.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredCosts.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredCosts.slice((safePage - 1) * rowsPerPage, safePage * rowsPerPage);

  const openCreateModal = () => {
    setEditingCost(null);
    setFormData(createEmptyForm());
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (cost) => {
    setEditingCost(cost);
    setFormData({
      date: cost.date ? new Date(cost.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      item: cost.item || '',
      quantity: cost.quantity ?? '',
      location: cost.location || '',
      paymentAmount: cost.paymentAmount ?? '',
      description: cost.description || ''
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      const payload = {
        ...formData,
        quantity: Number(formData.quantity),
        paymentAmount: Number(formData.paymentAmount)
      };
      if (editingCost) {
        await purchaserExtrasService.updateTransportCost(editingCost._id, payload);
        setSuccessMsg(isAmharic ? 'የትራንስፖርት ወጪ ተሻሽሏል!' : 'Transport cost updated successfully!');
      } else {
        await purchaserExtrasService.createTransportCost(payload);
        setSuccessMsg(isAmharic ? 'አዲስ የትራንስፖርት ወጪ ተመዝግቧል!' : 'Transport cost added successfully!');
      }
      setModalOpen(false);
      fetchCosts();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save transport cost');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cost) => {
    if (!window.confirm(`Delete transport cost for "${cost.item}" (${cost.location})?`)) return;
    try {
      await purchaserExtrasService.deleteTransportCost(cost._id);
      setSuccessMsg(isAmharic ? 'የትራንስፖርት ወጪ ተሰርዟል።' : 'Transport cost deleted.');
      fetchCosts();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete transport cost');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800 print:border-slate-300">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Truck className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የትራንስፖርት ወጪ አስተዳደር (Transport Cost)' : 'Transport Cost Management'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'ለብድር ግብይቶች እና ለግዥ እቃዎች የትራንስፖርት ወጪዎችን ይመዝግቡ እና ይከታተሉ'
              : 'Register and track transport costs for credit transactions'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={fetchCosts}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>{isAmharic ? 'የትራንስፖርት ወጪ ጨምር' : 'Add Transport Cost'}</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2 print:hidden">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2 print:hidden">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search & Export PDF */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 print:hidden">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder={isAmharic ? 'ፈልግ...' : 'Search by item, location, description...'}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#00ced1]"
          />
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 hover:bg-rose-500/20 font-bold text-xs transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isAmharic ? 'PDF አውርድ' : 'Export PDF'}</span>
        </button>
      </div>

      {/* Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የትራንስፖርት ወጪዎች በመጫን ላይ...' : 'Loading transport costs...'}
          </div>
        ) : paginated.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic ? 'ምንም የትራንስፖርት ወጪ አልተገኘም።' : 'No transport costs found.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="pb-3 pl-1">Date</th>
                  <th className="pb-3">Item</th>
                  <th className="pb-3 text-right">Quantity</th>
                  <th className="pb-3">Location</th>
                  <th className="pb-3 text-right">Payment Amount</th>
                  <th className="pb-3">Description</th>
                  <th className="pb-3 text-right pr-1 print:hidden">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginated.map((cost) => (
                  <tr key={cost._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pl-1 font-mono text-slate-500 whitespace-nowrap">
                      {cost.date ? new Date(cost.date).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3.5 font-bold text-slate-900 dark:text-white">
                      {cost.item}
                    </td>
                    <td className="py-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {Number(cost.quantity || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{cost.location}</span>
                      </span>
                    </td>
                    <td className="py-3.5 text-right font-mono font-bold text-[#00ced1] whitespace-nowrap">
                      ETB {Number(cost.paymentAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {cost.description || '—'}
                    </td>
                    <td className="py-3.5 pr-1 text-right print:hidden">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewCost(cost)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget(cost)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'ማስረጃዎች / ፋይሎች' : 'Attachments (Evidence)'}
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>

                        {canFullControl && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(cost)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                              title={isAmharic ? 'አስተካክል' : 'Edit'}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(cost)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-colors cursor-pointer"
                              title={isAmharic ? 'ሰርዝ' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {!loading && filteredCosts.length > 0 && (
          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 print:hidden">
            <span>
              Showing {(safePage - 1) * rowsPerPage + 1} to {Math.min(safePage * rowsPerPage, filteredCosts.length)} of{' '}
              {filteredCosts.length} records
            </span>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span>Rows per page:</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 font-mono font-bold">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Transport Cost Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {editingCost ? 'Edit Transport Cost' : 'Add Transport Cost'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Register a new transport cost for credit transaction.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Item *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter item name"
                    value={formData.item}
                    onChange={(e) => setFormData({ ...formData, item: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    placeholder="Enter quantity"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Location *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter location"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Payment Amount (ETB) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    placeholder="Enter payment amount"
                    value={formData.paymentAmount}
                    onChange={(e) => setFormData({ ...formData, paymentAmount: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Additional notes about the transport"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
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
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  <Truck className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : editingCost ? 'Save Changes' : 'Add Transport Cost'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail View Modal */}
      <DetailViewModal
        isOpen={Boolean(viewCost)}
        onClose={() => setViewCost(null)}
        icon={Truck}
        title={viewCost?.item || 'Transport Cost'}
        subtitle={
          viewCost
            ? `${viewCost.location} • ${viewCost.date ? new Date(viewCost.date).toLocaleDateString() : ''}`
            : ''
        }
        sections={
          viewCost
            ? [
                {
                  title: isAmharic ? 'የትራንስፖርት ወጪ ዝርዝር' : 'Transport Cost Details',
                  fields: [
                    { label: 'Date', value: viewCost.date ? new Date(viewCost.date).toLocaleDateString() : '—', mono: true },
                    { label: 'Item', value: viewCost.item, bold: true },
                    { label: 'Quantity', value: Number(viewCost.quantity || 0).toLocaleString(), mono: true },
                    { label: 'Location', value: viewCost.location },
                    { label: 'Payment Amount', value: `ETB ${Number(viewCost.paymentAmount || 0).toLocaleString()}`, mono: true, bold: true, className: 'text-[#00ced1]' },
                    { label: 'Recorded By', value: viewCost.createdBy?.email || '—' },
                    { label: 'Description', value: viewCost.description || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />
      {evidenceTarget && (
        <EvidenceDrawer
          isOpen={Boolean(evidenceTarget)}
          onClose={() => setEvidenceTarget(null)}
          entityType="TransportCost"
          entityId={evidenceTarget._id}
          entityTitle={`Transport Cost — ${evidenceTarget.item || evidenceTarget._id}`}
        />
      )}
    </div>
  );
}
