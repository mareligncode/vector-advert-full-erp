import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CreditCard,
  Plus,
  Search,
  Download,
  Eye,
  Edit2,
  Trash2,
  Banknote,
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

const TYPE_LABELS = {
  credit_given: { en: 'Credit Given', am: 'የተሰጠ ብድር' },
  buy_product: { en: 'Buy Product', am: 'የምርት ግዥ' },
  credit_received: { en: 'Credit Received', am: 'የተወሰደ ብድር' }
};

export default function CreditManagementList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  // Purchaser can only create & read; CAO has full control (pay, edit, delete)
  const canFullControl = hasAnyRole(user, [ROLES.CAO]);

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [payModalEntry, setPayModalEntry] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [viewEntry, setViewEntry] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const createEmptyForm = () => ({
    date: new Date().toISOString().split('T')[0],
    creditorName: '',
    creditorContact: '',
    productName: '',
    quantity: '',
    unitPrice: '',
    transactionType: 'credit_given',
    dueDate: '',
    notes: ''
  });

  const [formData, setFormData] = useState(createEmptyForm());

  const fetchEntries = useCallback(async () => {
    try {
      setLoading(true);
      const res = await purchaserExtrasService.getCreditEntries();
      setEntries(res.data || []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to load credit transactions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const filteredEntries = entries.filter((e) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      e.creditorName?.toLowerCase().includes(q) ||
      e.productName?.toLowerCase().includes(q) ||
      e.creditorContact?.toLowerCase().includes(q) ||
      e.notes?.toLowerCase().includes(q) ||
      e.status?.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredEntries.slice((safePage - 1) * rowsPerPage, safePage * rowsPerPage);

  const computedTotal = (Number(formData.quantity) || 0) * (Number(formData.unitPrice) || 0);

  const openCreateModal = () => {
    setEditingEntry(null);
    setFormData(createEmptyForm());
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (entry) => {
    setEditingEntry(entry);
    setFormData({
      date: entry.date ? new Date(entry.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      creditorName: entry.creditorName || '',
      creditorContact: entry.creditorContact || '',
      productName: entry.productName || '',
      quantity: entry.quantity ?? '',
      unitPrice: entry.unitPrice ?? '',
      transactionType: entry.transactionType || 'credit_given',
      dueDate: entry.dueDate ? new Date(entry.dueDate).toISOString().split('T')[0] : '',
      notes: entry.notes || ''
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
        unitPrice: Number(formData.unitPrice)
      };
      if (editingEntry) {
        await purchaserExtrasService.updateCreditEntry(editingEntry._id, payload);
        setSuccessMsg(isAmharic ? 'የብድር መዝገብ ተሻሽሏል!' : 'Credit transaction updated successfully!');
      } else {
        await purchaserExtrasService.createCreditEntry(payload);
        setSuccessMsg(isAmharic ? 'አዲስ የብድር መዝገብ ተመዝግቧል!' : 'Credit transaction added successfully!');
      }
      setModalOpen(false);
      fetchEntries();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save credit transaction');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModalEntry) return;
    try {
      setSaving(true);
      setErrorMsg('');
      await purchaserExtrasService.recordCreditEntryPayment(payModalEntry._id, {
        amount: Number(payAmount)
      });
      setSuccessMsg(isAmharic ? 'ክፍያ በተሳካ ሁኔታ ተመዝግቧል!' : 'Payment recorded successfully!');
      setPayModalEntry(null);
      setPayAmount('');
      fetchEntries();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry) => {
    if (!window.confirm(`Delete credit transaction for "${entry.creditorName}" (${entry.productName})?`)) return;
    try {
      await purchaserExtrasService.deleteCreditEntry(entry._id);
      setSuccessMsg(isAmharic ? 'መዝገቡ ተሰርዟል።' : 'Credit transaction deleted.');
      fetchEntries();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete credit transaction');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800 print:border-slate-300">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የብድር አስተዳደር (Credit Management)' : 'Credit Management'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የብድር ግብይቶችን፣ የምርት ግዥዎችን እና ክፍያዎችን ይከታተሉ'
              : 'Track credit transactions, buy products, and manage payments'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={fetchEntries}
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
            <span>{isAmharic ? 'አዲስ ግብይት ጨምር' : 'Add Transaction'}</span>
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
            placeholder={isAmharic ? 'ፈልግ...' : 'Search by creditor, product, status...'}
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
            {isAmharic ? 'የብድር መዝገቦች በመጫን ላይ...' : 'Loading credit transactions...'}
          </div>
        ) : paginated.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic ? 'ምንም የብድር መዝገብ አልተገኘም።' : 'No credit transactions found.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="pb-3 pl-1">Date</th>
                  <th className="pb-3">Creditor Name</th>
                  <th className="pb-3">Product Name</th>
                  <th className="pb-3 text-right">Quantity</th>
                  <th className="pb-3 text-right">Unit Price</th>
                  <th className="pb-3 text-right">Total Amount</th>
                  <th className="pb-3">Type</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Paid</th>
                  <th className="pb-3">Due Date</th>
                  <th className="pb-3 text-right pr-1 print:hidden">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginated.map((entry) => {
                  const typeInfo = TYPE_LABELS[entry.transactionType] || TYPE_LABELS.credit_given;
                  const isPaid = entry.status === 'paid';
                  const isPartial = entry.status === 'partial';
                  return (
                    <tr key={entry._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-mono text-slate-500 whitespace-nowrap">
                        {entry.date ? new Date(entry.date).toISOString().split('T')[0] : '—'}
                      </td>
                      <td className="py-3.5 font-semibold text-slate-900 dark:text-white">
                        {entry.creditorName}
                      </td>
                      <td className="py-3.5 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                        {entry.productName}
                      </td>
                      <td className="py-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                        {Number(entry.quantity || 0).toLocaleString()}
                      </td>
                      <td className="py-3.5 text-right font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        ETB {Number(entry.unitPrice || 0).toLocaleString()}
                      </td>
                      <td className="py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        ETB {Number(entry.totalAmount || 0).toLocaleString()}
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400 font-bold text-[10px]">
                          {isAmharic ? typeInfo.am : typeInfo.en}
                        </span>
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] capitalize ${
                            isPaid
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : isPartial
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {entry.status || 'unpaid'}
                        </span>
                      </td>
                      <td className="py-3.5 text-right font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        ETB {Number(entry.paidAmount || 0).toLocaleString()}
                      </td>
                      <td className="py-3.5 font-mono text-slate-500 whitespace-nowrap">
                        {entry.dueDate ? new Date(entry.dueDate).toISOString().split('T')[0] : '—'}
                      </td>
                      <td className="py-3.5 pr-1 text-right print:hidden">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewEntry(entry)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEvidenceTarget(entry)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ማስረጃዎች / ፋይሎች' : 'Attachments (Evidence)'}
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>

                          {canFullControl && !isPaid && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayModalEntry(entry);
                                setPayAmount(String(Math.max(0, (entry.totalAmount || 0) - (entry.paidAmount || 0))));
                                setErrorMsg('');
                              }}
                              className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 transition-colors cursor-pointer"
                              title={isAmharic ? 'ክፍያ መዝግብ' : 'Record Payment'}
                            >
                              <Banknote className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {canFullControl && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(entry)}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                                title={isAmharic ? 'አስተካክል' : 'Edit'}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(entry)}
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {!loading && filteredEntries.length > 0 && (
          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 print:hidden">
            <span>
              Showing {(safePage - 1) * rowsPerPage + 1} to {Math.min(safePage * rowsPerPage, filteredEntries.length)} of{' '}
              {filteredEntries.length} records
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

      {/* Add / Edit Credit Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {editingEntry ? 'Edit Credit Transaction' : 'Add Credit Transaction'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Register a new credit transaction or buy product.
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
                    Creditor Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter creditor name"
                    value={formData.creditorName}
                    onChange={(e) => setFormData({ ...formData, creditorName: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Creditor Contact
                  </label>
                  <input
                    type="text"
                    placeholder="Enter contact number"
                    value={formData.creditorContact}
                    onChange={(e) => setFormData({ ...formData, creditorContact: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter product name"
                    value={formData.productName}
                    onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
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
                    Unit Price (ETB) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    placeholder="Enter unit price"
                    value={formData.unitPrice}
                    onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Total Amount
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={computedTotal > 0 ? `ETB ${computedTotal.toLocaleString()}` : 'Auto-calculated'}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-[#0b1220] border border-slate-200 dark:border-slate-800 font-mono font-bold text-[#00ced1]"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Transaction Type *
                  </label>
                  <select
                    value={formData.transactionType}
                    onChange={(e) => setFormData({ ...formData, transactionType: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  >
                    <option value="credit_given">Credit Given</option>
                    <option value="buy_product">Buy Product</option>
                    <option value="credit_received">Credit Received</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Enter any additional notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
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
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingEntry ? 'Save Changes' : 'Add Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CAO Only: Record Payment Modal */}
      {payModalEntry && canFullControl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Record Payment ({payModalEntry.creditorName})
              </h3>
              <button
                type="button"
                onClick={() => setPayModalEntry(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] flex justify-between items-center">
                <span className="text-slate-400">Remaining Balance:</span>
                <span className="font-mono font-bold text-amber-500">
                  ETB {Math.max(0, (payModalEntry.totalAmount || 0) - (payModalEntry.paidAmount || 0)).toLocaleString()}
                </span>
              </div>
              <div>
                <label className="block font-semibold mb-1">Payment Amount (ETB) *</label>
                <input
                  type="number"
                  min="0.01"
                  max={Math.max(0, (payModalEntry.totalAmount || 0) - (payModalEntry.paidAmount || 0))}
                  step="any"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono text-right"
                />
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPayModalEntry(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail View Modal */}
      <DetailViewModal
        isOpen={Boolean(viewEntry)}
        onClose={() => setViewEntry(null)}
        icon={CreditCard}
        title={viewEntry?.creditorName || 'Credit Transaction'}
        subtitle={
          viewEntry
            ? `${viewEntry.productName} • ${viewEntry.date ? new Date(viewEntry.date).toLocaleDateString() : ''}`
            : ''
        }
        badge={
          viewEntry
            ? {
                label: viewEntry.status || 'unpaid',
                className:
                  viewEntry.status === 'paid'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : viewEntry.status === 'partial'
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'bg-rose-500/15 text-rose-400'
              }
            : null
        }
        sections={
          viewEntry
            ? [
                {
                  title: isAmharic ? 'የብድር ግብይት ዝርዝር' : 'Credit Transaction Details',
                  fields: [
                    { label: 'Date', value: viewEntry.date ? new Date(viewEntry.date).toISOString().split('T')[0] : '—', mono: true },
                    { label: 'Creditor Name', value: viewEntry.creditorName, bold: true },
                    { label: 'Creditor Contact', value: viewEntry.creditorContact || '—', mono: true },
                    { label: 'Product Name', value: viewEntry.productName, bold: true },
                    { label: 'Quantity', value: Number(viewEntry.quantity || 0).toLocaleString(), mono: true },
                    { label: 'Unit Price', value: `ETB ${Number(viewEntry.unitPrice || 0).toLocaleString()}`, mono: true },
                    { label: 'Total Amount', value: `ETB ${Number(viewEntry.totalAmount || 0).toLocaleString()}`, mono: true, bold: true, className: 'text-[#00ced1]' },
                    { label: 'Paid Amount', value: `ETB ${Number(viewEntry.paidAmount || 0).toLocaleString()}`, mono: true, className: 'text-emerald-400' },
                    { label: 'Remaining Balance', value: `ETB ${Math.max(0, (viewEntry.totalAmount || 0) - (viewEntry.paidAmount || 0)).toLocaleString()}`, mono: true, className: 'text-amber-500' },
                    { label: 'Type', value: (TYPE_LABELS[viewEntry.transactionType]?.en || viewEntry.transactionType) },
                    { label: 'Due Date', value: viewEntry.dueDate ? new Date(viewEntry.dueDate).toISOString().split('T')[0] : '—', mono: true },
                    { label: 'Recorded By', value: viewEntry.createdBy?.email || '—' },
                    { label: 'Notes', value: viewEntry.notes || '—', span: 2 }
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
          entityType="PurchaserCreditEntry"
          entityId={evidenceTarget._id}
          entityTitle={`Credit Entry — ${evidenceTarget.creditorName || ''} ${evidenceTarget.productName || ''}`.trim()}
        />
      )}
    </div>
  );
}
