import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Users2,
  Plus,
  RefreshCw,
  CreditCard,
  Building2,
  CheckCircle2,
  AlertCircle,
  X,
  Phone,
  Mail,
  Receipt,
  Eye,
  Paperclip
} from 'lucide-react';
import supplierCreditService from '../../services/supplierCreditService';
import DetailViewModal from '../../components/common/DetailViewModal';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

export default function SupplierCreditList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canManageSuppliers = hasAnyRole(user, [ROLES.PURCHASING, ...MANAGEMENT_ROLES]);
  const canManagePayments = hasAnyRole(user, [ROLES.FINANCE, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);

  const [activeTab, setActiveTab] = useState('suppliers');
  const [suppliers, setSuppliers] = useState([]);
  const [credits, setCredits] = useState([]);
  const [payments, setPayments] = useState([]);
  const [creditFilter, setCreditFilter] = useState('open'); // 'open' | 'all' | 'paid'
  const [viewRecord, setViewRecord] = useState(null); // { type: 'supplier'|'credit'|'payment', data }
  const [evidenceTarget, setEvidenceTarget] = useState(null); // { entityType, id, title }
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedCredit, setSelectedCredit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form: Create Supplier
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    code: '',
    phone: '',
    email: '',
    tin: '',
    businessType: '',
    location: '',
    itemDescription: '',
    paymentTerms: 'Credit - 30 days'
  });

  // Form: Record Payment
  const [paymentForm, setPaymentForm] = useState({
    creditTransactionId: '',
    amount: 0,
    paymentMethod: 'bank_transfer',
    paymentReference: '',
    notes: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [supRes, credRes, payRes] = await Promise.allSettled([
        supplierCreditService.getSuppliers(),
        supplierCreditService.getCreditTransactions(),
        canManagePayments ? supplierCreditService.getCreditPayments() : Promise.resolve({ data: [] })
      ]);

      if (supRes.status === 'fulfilled') setSuppliers(supRes.value.data || []);
      if (credRes.status === 'fulfilled') setCredits(credRes.value.data || []);
      if (payRes.status === 'fulfilled') setPayments(payRes.value.data || []);
    } catch (err) {
      console.error('Error fetching suppliers and credits:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getNextSupplierCode = (existingSuppliers = []) => {
    const year = new Date().getFullYear();
    const yearPattern = new RegExp(`^SUP-${year}-(\\d+)$`, 'i');
    const genericPattern = /^SUP-(?:\d{4}-)?(\d+)$/i;
    let maxSeq = 0;
    existingSuppliers.forEach((s) => {
      const m = String(s?.code || '').trim().match(yearPattern) || String(s?.code || '').trim().match(genericPattern);
      if (m && m[1]) {
        const n = parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    });
    return `SUP-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
  };

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      await supplierCreditService.createSupplier({
        ...supplierForm,
        code: undefined
      });
      setSuccessMsg('Supplier added to directory!');
      setSupplierForm({
        name: '',
        code: '',
        phone: '',
        email: '',
        tin: '',
        businessType: '',
        location: '',
        itemDescription: '',
        paymentTerms: 'Credit - 30 days'
      });
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to create supplier');
    } finally {
      setSaving(false);
    }
  };

  const formatGrvItems = (grv) => {
    const names = (grv?.items || [])
      .map((it) => it.itemName || it.stockItemId?.name)
      .filter(Boolean);
    return names.length > 0 ? names.join(', ') : '—';
  };

  const getCreditMetrics = (c) => {
    const total = Number(c?.creditAmount ?? c?.totalAmount ?? 0);
    const paid = Number(c?.debitAmount ?? 0);
    const remaining = Math.max(0, Number(c?.balance ?? c?.remainingBalance ?? total - paid));
    const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
    return { total, paid, remaining, pct };
  };

  const handleOpenPayModal = (credit) => {
    const { remaining } = getCreditMetrics(credit);
    setSelectedCredit(credit);
    setPaymentForm({
      creditTransactionId: credit._id,
      amount: remaining,
      paymentMethod: 'bank_transfer',
      paymentReference: '',
      notes: `Payment for ${credit.transactionCode || 'Vendor Bill'}`
    });
    setPayModalOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      await supplierCreditService.recordCreditPayment({
        ...paymentForm,
        referenceNumber: paymentForm.paymentReference
      });
      setSuccessMsg('Payment recorded and vendor payable updated!');
      setPayModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const filteredCredits = credits.filter((c) => {
    const { remaining } = getCreditMetrics(c);
    if (creditFilter === 'open') return remaining > 0;
    if (creditFilter === 'paid') return remaining <= 0;
    return true;
  });

  const totalOutstanding = credits.reduce(
    (sum, c) => sum + getCreditMetrics(c).remaining,
    0
  );

  const suppliersPag = useSearchPagination(suppliers, {
    searchExtractor: (s) =>
      [s.code, s.name, s.phone, s.email, s.tin, s.businessType, s.location, s.itemDescription, s.paymentTerms, s.status].join(' ')
  });
  const creditsPag = useSearchPagination(filteredCredits, {
    searchExtractor: (c) =>
      [c.transactionCode, c.creditCode, c.grvId?.grvCode, c.supplierId?.name, formatGrvItems(c.grvId), c.paymentStatus].join(' ')
  });
  const paymentsPag = useSearchPagination(payments, {
    searchExtractor: (p) =>
      [
        p.paymentCode,
        p.supplierId?.name,
        p.creditTransactionId?.transactionCode,
        p.creditTransactionId?.grvId?.grvCode,
        p.paymentMethod,
        p.referenceNumber,
        p.paymentReference
      ].join(' ')
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Users2 className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'አቅራቢዎችና የብድር ክፍያ (Suppliers & Accounts Payable)' : 'Suppliers & Vendor Payables'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Supplier master records, GRV credit payables, aging liabilities, and payment vouchers.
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

          {canManageSuppliers && (
            <button
              type="button"
              onClick={() => {
                setSupplierForm((prev) => ({
                  ...prev,
                  code: getNextSupplierCode(suppliers)
                }));
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Register New Supplier</span>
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

      {/* Quick Stats Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-semibold uppercase">Registered Suppliers</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{suppliers.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#00ced1]/10 text-[#00ced1]">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-amber-500/20 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-amber-500 font-semibold uppercase">
              {isAmharic ? 'ጠቅላላ ያልተከፈለ እዳ' : 'Total Outstanding Liabilities'}
            </div>
            <div className="text-2xl font-black text-amber-500 font-mono mt-1">
              ETB {Math.round(totalOutstanding).toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-emerald-500/20 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-emerald-400 font-semibold uppercase">
              {isAmharic ? 'የተፈጸሙ ክፍያዎች' : 'Payment Transactions'}
            </div>
            <div className="text-2xl font-black text-emerald-400 font-mono mt-1">{payments.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
            <Receipt className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('suppliers')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'suppliers'
              ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20'
              : 'bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-800/80'
          }`}
        >
          {isAmharic ? 'የአቅራቢዎች ማውጫ' : 'Suppliers Directory'}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('credits')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'credits'
              ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20'
              : 'bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-800/80'
          }`}
        >
          {isAmharic ? 'የአቅራቢዎች ብድር (Payables)' : 'Vendor Credit Bills (Payables)'}
        </button>

        {canManagePayments && (
          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'payments'
                ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20'
                : 'bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-800/80'
            }`}
          >
            {isAmharic ? 'የክፍያ ታሪክ' : 'Payment History'}
          </button>
        )}
      </div>

      {/* Content based on Active Tab */}
      {activeTab === 'suppliers' && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden space-y-4">
          <SearchInput
            value={suppliersPag.searchTerm}
            onChange={suppliersPag.setSearchTerm}
            placeholder={isAmharic ? 'በአቅራቢ ስም፣ ኮድ፣ ስልክ ወይም TIN ፈልግ...' : 'Search suppliers by name, code, phone, email, or TIN...'}
          />
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500">
              {isAmharic ? 'አቅራቢዎች በመጫን ላይ...' : 'Loading suppliers...'}
            </div>
          ) : suppliersPag.totalItems === 0 ? (
            <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              {isAmharic
                ? 'እስካሁን የተመዘገበ አቅራቢ የለም። "አዲስ አቅራቢ መዝግብ" የሚለውን ይጫኑ።'
                : 'No suppliers registered yet. Click "Register New Supplier".'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                    <th className="pb-3 pl-1">{isAmharic ? 'የአቅራቢ ኮድና ስም' : 'Supplier Code & Name'}</th>
                    <th className="pb-3">{isAmharic ? 'የስራ ዘርፍ' : 'Business Type'}</th>
                    <th className="pb-3">{isAmharic ? 'አድራሻ / ቦታ' : 'Location'}</th>
                    <th className="pb-3">{isAmharic ? 'የእቃ መግለጫ' : 'Item Description'}</th>
                    <th className="pb-3">{isAmharic ? 'መገናኛ' : 'Contact Details'}</th>
                    <th className="pb-3">{isAmharic ? 'የክፍያ ሁኔታ' : 'Payment Terms'}</th>
                    <th className="pb-3">{isAmharic ? 'የTIN ቁጥር' : 'TIN Number'}</th>
                    <th className="pb-3">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                    <th className="pb-3 text-right pr-1">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {suppliersPag.paginatedItems.map((s) => (
                    <tr key={s._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-medium text-slate-900 dark:text-slate-100">
                        <span className="font-mono text-[11px] text-[#00ced1] block font-bold">{s.code}</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{s.name}</span>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {s.businessType || '—'}
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        {s.location || s.address?.city || '—'}
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300 max-w-[200px] truncate" title={s.itemDescription || ''}>
                        {s.itemDescription || '—'}
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1 text-[11px]">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{s.phone || 'N/A'}</span>
                        </div>
                        {s.email && (
                          <div className="flex items-center gap-1 text-[11px] text-slate-400">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{s.email}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 text-slate-700 dark:text-slate-300 font-medium">
                        {s.paymentTerms || 'Credit - 30 days'}
                      </td>

                      <td className="py-3.5 font-mono text-slate-500">{s.tin || 'N/A'}</td>

                      <td className="py-3.5">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-[10px] uppercase">
                          {s.status || 'Active'}
                        </span>
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <button
                          type="button"
                          onClick={() => setViewRecord({ type: 'supplier', data: s })}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget({ entityType: 'Supplier', id: s._id, title: `Supplier — ${s.name}` })}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'ማስረጃዎች / ፋይሎች' : 'Attachments (Evidence)'}
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!loading && (
            <TablePagination
              totalItems={suppliersPag.totalItems}
              page={suppliersPag.page}
              rowsPerPage={suppliersPag.rowsPerPage}
              onPageChange={suppliersPag.setPage}
              onRowsPerPageChange={suppliersPag.setRowsPerPage}
            />
          )}
        </div>
      )}

      {activeTab === 'credits' && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {[
                { key: 'open', label: isAmharic ? 'ያልተከፈሉ / በከፊል' : 'Unpaid & Partial' },
                { key: 'all', label: isAmharic ? 'ሁሉም' : 'All Bills' },
                { key: 'paid', label: isAmharic ? 'የተከፈሉ' : 'Fully Paid' }
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setCreditFilter(f.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    creditFilter === f.key
                      ? 'bg-[#00ced1]/20 text-[#00ced1] border border-[#00ced1]/40'
                      : 'bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="text-xs font-mono font-bold text-amber-500">
              {isAmharic ? 'ጠቅላላ ቀሪ ዕዳ:' : 'Total Outstanding:'} ETB {totalOutstanding.toLocaleString()}
            </div>
          </div>

          <SearchInput
            value={creditsPag.searchTerm}
            onChange={creditsPag.setSearchTerm}
            placeholder={isAmharic ? 'በኮድ፣ GRV፣ አቅራቢ ወይም እቃ ፈልግ...' : 'Search bills by code, GRV, supplier, or item...'}
          />

          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500">Loading vendor credits...</div>
          ) : creditsPag.totalItems === 0 ? (
            <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              No credit bills matching this filter. They appear once GRVs are accepted.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                    <th className="pb-3 pl-1">Bill Code / GRV</th>
                    <th className="pb-3">Supplier</th>
                    <th className="pb-3">Item Name</th>
                    <th className="pb-3 text-right">Total Bill</th>
                    <th className="pb-3 text-right">Paid</th>
                    <th className="pb-3 text-right">Remaining</th>
                    <th className="pb-3 min-w-[140px]">Progress</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right pr-1">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {creditsPag.paginatedItems.map((c) => {
                    const { total, paid, remaining, pct } = getCreditMetrics(c);
                    const isUnpaid = remaining > 0;
                    const statusLabel = c.paymentStatus || (remaining <= 0 ? 'paid' : paid > 0 ? 'partially_paid' : 'unpaid');
                    return (
                      <tr key={c._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                          {c.transactionCode || c.creditCode || 'CTX'}
                          <span className="block text-[10px] text-slate-400 font-normal">
                            GRV: {c.grvId?.grvCode || 'Delivered'}
                          </span>
                        </td>

                        <td className="py-3.5 font-medium text-slate-900 dark:text-slate-100">
                          {c.supplierId?.name || 'Vendor'}
                        </td>

                        <td className="py-3.5 text-slate-600 dark:text-slate-300 max-w-[200px] truncate" title={formatGrvItems(c.grvId)}>
                          {formatGrvItems(c.grvId)}
                        </td>

                        <td className="py-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                          ETB {total.toLocaleString()}
                        </td>

                        <td className="py-3.5 text-right font-mono text-emerald-400 font-semibold">
                          ETB {paid.toLocaleString()}
                        </td>

                        <td className="py-3.5 text-right font-mono font-bold text-amber-500">
                          ETB {remaining.toLocaleString()}
                        </td>

                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  pct >= 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[10px] font-bold text-slate-500 w-8 text-right">{pct}%</span>
                          </div>
                        </td>

                        <td className="py-3.5">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                              statusLabel === 'paid'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : statusLabel === 'partially_paid'
                                ? 'bg-amber-500/15 text-amber-500'
                                : 'bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            {statusLabel.replace('_', ' ')}
                          </span>
                        </td>

                        <td className="py-3.5 pr-1 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewRecord({ type: 'credit', data: c })}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                              title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEvidenceTarget({ entityType: 'CreditTransaction', id: c._id, title: `Supplier Credit — ${c.transactionCode || c._id}` })}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                              title={isAmharic ? 'ማስረጃዎች / ፋይሎች' : 'Attachments (Evidence)'}
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                            </button>
                            {isUnpaid && canManagePayments && (
                              <button
                                type="button"
                                onClick={() => handleOpenPayModal(c)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] cursor-pointer"
                              >
                                Pay Bill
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
              totalItems={creditsPag.totalItems}
              page={creditsPag.page}
              rowsPerPage={creditsPag.rowsPerPage}
              onPageChange={creditsPag.setPage}
              onRowsPerPageChange={creditsPag.setRowsPerPage}
            />
          )}
        </div>
      )}

      {activeTab === 'payments' && canManagePayments && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden space-y-4">
          <SearchInput
            value={paymentsPag.searchTerm}
            onChange={paymentsPag.setSearchTerm}
            placeholder={isAmharic ? 'በክፍያ ኮድ፣ አቅራቢ፣ GRV ወይም ማጣቀሻ ፈልግ...' : 'Search payments by code, supplier, GRV, method, or reference...'}
          />
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500">Loading payment history...</div>
          ) : paymentsPag.totalItems === 0 ? (
            <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              No payments recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                    <th className="pb-3 pl-1">Payment / Date</th>
                    <th className="pb-3">Supplier</th>
                    <th className="pb-3">Item Name</th>
                    <th className="pb-3">Bill / GRV</th>
                    <th className="pb-3">Method &amp; Ref</th>
                    <th className="pb-3 text-right">Paid (ETB)</th>
                    <th className="pb-3 min-w-[160px]">Bill Progress &amp; Remaining</th>
                    <th className="pb-3 text-right pr-1">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {paymentsPag.paginatedItems.map((p) => {
                    const tx = p.creditTransactionId || {};
                    const totalBill = Number(tx.creditAmount || 0);
                    const totalPaid = Number(tx.debitAmount || 0);
                    const rem = Math.max(0, Number(tx.balance ?? totalBill - totalPaid));
                    const pct = totalBill > 0 ? Math.min(100, Math.round((totalPaid / totalBill) * 100)) : 100;

                    return (
                      <tr key={p._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 pl-1 font-mono">
                          <span className="font-bold text-[#00ced1] block">{p.paymentCode || 'PAY'}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(p.paymentDate || p.createdAt).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="py-3.5 font-medium text-slate-900 dark:text-slate-100">
                          {p.supplierId?.name || 'Vendor'}
                        </td>
                        <td className="py-3.5 text-slate-600 dark:text-slate-300 max-w-[200px] truncate" title={formatGrvItems(tx.grvId)}>
                          {formatGrvItems(tx.grvId)}
                        </td>
                        <td className="py-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          <span className="block font-semibold">{tx.transactionCode || '—'}</span>
                          {tx.grvId?.grvCode && <span className="text-[10px] text-slate-400">GRV: {tx.grvId.grvCode}</span>}
                        </td>
                        <td className="py-3.5 text-slate-600 dark:text-slate-400">
                          <span className="capitalize block font-medium">{p.paymentMethod?.replace('_', ' ')}</span>
                          <span className="font-mono text-[10px] text-slate-400">{p.referenceNumber || p.paymentReference || 'N/A'}</span>
                        </td>
                        <td className="py-3.5 text-right font-mono font-bold text-emerald-400">
                          ETB {Number(p.amount || 0).toLocaleString()}
                        </td>
                        <td className="py-3.5 pr-3">
                          {totalBill > 0 ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="font-mono text-[10px] font-bold text-slate-400">{pct}%</span>
                              </div>
                              <div className="text-[10px] font-mono text-slate-500">
                                Rem:{' '}
                                <span className={rem > 0 ? 'text-amber-500 font-bold' : 'text-emerald-400 font-bold'}>
                                  ETB {rem.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 pr-1 text-right">
                          <button
                            type="button"
                            onClick={() => setViewRecord({ type: 'payment', data: p })}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEvidenceTarget({ entityType: 'CreditPayment', id: p._id, title: `Credit Payment — ${p.paymentCode || p._id}` })}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ማስረጃዎች / ፋይሎች' : 'Attachments (Evidence)'}
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>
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
              totalItems={paymentsPag.totalItems}
              page={paymentsPag.page}
              rowsPerPage={paymentsPag.rowsPerPage}
              onPageChange={paymentsPag.setPage}
              onRowsPerPageChange={paymentsPag.setRowsPerPage}
            />
          )}
        </div>
      )}

      {/* Modal: New Supplier */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Register Vendor / Supplier</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSupplier} className="space-y-4">
              <div>
                <label className="block font-semibold mb-1">Supplier Company Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Addis Vinyl Importers PLC"
                  value={supplierForm.name}
                  onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Code (Auto-generated)</label>
                  <input
                    type="text"
                    value={supplierForm.code}
                    readOnly
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-[#0b1220] border border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 font-mono cursor-not-allowed focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">TIN Number</label>
                  <input
                    type="text"
                    placeholder="e.g. 0012345678"
                    value={supplierForm.tin}
                    onChange={(e) => setSupplierForm({ ...supplierForm, tin: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Phone *</label>
                  <input
                    type="text"
                    required
                    placeholder="+251 911 223344"
                    value={supplierForm.phone}
                    onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="sales@addisvinyl.com"
                    value={supplierForm.email}
                    onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{isAmharic ? 'የስራ ዘርፍ (Business Type)' : 'Business Type'}</label>
                  <input
                    type="text"
                    placeholder="e.g. Importer, Wholesaler, Manufacturer"
                    value={supplierForm.businessType}
                    onChange={(e) => setSupplierForm({ ...supplierForm, businessType: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{isAmharic ? 'ቦታ / አድራሻ (Location)' : 'Location'}</label>
                  <input
                    type="text"
                    placeholder="e.g. Bole, Addis Ababa"
                    value={supplierForm.location}
                    onChange={(e) => setSupplierForm({ ...supplierForm, location: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">{isAmharic ? 'የእቃ መግለጫ (Item Description)' : 'Item Description'}</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Vinyl rolls, eco-solvent inks, acrylic sheets, aluminum profiles..."
                  value={supplierForm.itemDescription}
                  onChange={(e) => setSupplierForm({ ...supplierForm, itemDescription: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 resize-none"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Standard Payment Terms</label>
                <input
                  type="text"
                  value={supplierForm.paymentTerms}
                  onChange={(e) => setSupplierForm({ ...supplierForm, paymentTerms: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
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
                  {saving ? 'Saving...' : 'Register Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Payment */}
      {payModalOpen && selectedCredit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Record Supplier Payment ({selectedCredit.supplierId?.name})
              </h3>
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] flex justify-between items-center">
                <span className="text-slate-400">Total Outstanding Balance:</span>
                <span className="font-mono font-bold text-amber-500">
                  ETB {getCreditMetrics(selectedCredit).remaining.toLocaleString()}
                </span>
              </div>

              <div>
                <label className="block font-semibold mb-1">Payment Amount (ETB) *</label>
                <input
                  type="number"
                  min="0.01"
                  max={getCreditMetrics(selectedCredit).remaining}
                  step="any"
                  required
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono text-right"
                />
                <div className="text-[11px] text-slate-400 mt-1 text-right font-mono">
                  Remaining after payment: ETB{' '}
                  {Math.max(0, getCreditMetrics(selectedCredit).remaining - Number(paymentForm.amount || 0)).toLocaleString()}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Payment Method</label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  >
                    <option value="bank_transfer">CBE / Bank Transfer</option>
                    <option value="telebirr">Telebirr SuperApp</option>
                    <option value="cbe_birr">CBE Birr</option>
                    <option value="cheque">Bank Cheque</option>
                    <option value="cash">Cash / Petty Cash</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Bank Ref / Cheque #</label>
                  <input
                    type="text"
                    placeholder="e.g. FT26090123"
                    value={paymentForm.paymentReference}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentReference: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Processing...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail View Modal */}
      <DetailViewModal
        isOpen={Boolean(viewRecord)}
        onClose={() => setViewRecord(null)}
        icon={viewRecord?.type === 'supplier' ? Building2 : viewRecord?.type === 'credit' ? CreditCard : Receipt}
        title={
          viewRecord?.type === 'supplier'
            ? viewRecord.data?.name || 'Supplier'
            : viewRecord?.type === 'credit'
            ? viewRecord.data?.transactionCode || viewRecord.data?.creditCode || 'Vendor Credit Bill'
            : viewRecord?.data?.paymentCode || viewRecord?.data?.referenceNumber || 'Payment Transaction'
        }
        subtitle={
          viewRecord?.type === 'supplier'
            ? `${viewRecord.data?.code || 'SUP'} • ${viewRecord.data?.paymentTerms || 'Credit - 30 days'}`
            : viewRecord?.type === 'credit'
            ? `${viewRecord.data?.supplierId?.name || 'Vendor'} • GRV: ${viewRecord.data?.grvId?.grvCode || 'Delivered'}`
            : `${viewRecord?.data?.supplierId?.name || 'Vendor'} • ${
                viewRecord?.data?.paymentDate || viewRecord?.data?.createdAt
                  ? new Date(viewRecord.data.paymentDate || viewRecord.data.createdAt).toLocaleString()
                  : ''
              }`
        }
        badge={
          viewRecord?.type === 'supplier'
            ? { label: viewRecord.data?.status || 'Active', className: 'bg-emerald-500/15 text-emerald-400' }
            : viewRecord?.type === 'credit'
            ? {
                label: (viewRecord.data?.paymentStatus || 'unpaid').replace('_', ' '),
                className:
                  getCreditMetrics(viewRecord.data).remaining > 0
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'bg-emerald-500/15 text-emerald-400'
              }
            : viewRecord?.type === 'payment'
            ? { label: viewRecord.data?.paymentMethod?.replace('_', ' ') || 'Paid', className: 'bg-emerald-500/15 text-emerald-400' }
            : null
        }
        sections={
          viewRecord?.type === 'supplier'
            ? [
                {
                  title: isAmharic ? 'የአቅራቢ መረጃ' : 'Supplier Details',
                  fields: [
                    { label: isAmharic ? 'ኮድ' : 'Supplier Code', value: viewRecord.data?.code, mono: true },
                    { label: isAmharic ? 'ስም' : 'Supplier Name', value: viewRecord.data?.name, bold: true },
                    { label: isAmharic ? 'ስልክ' : 'Phone', value: viewRecord.data?.phone || 'N/A', mono: true },
                    { label: isAmharic ? 'ኢሜይል' : 'Email', value: viewRecord.data?.email || 'N/A' },
                    { label: isAmharic ? 'የTIN ቁጥር' : 'TIN Number', value: viewRecord.data?.tin || 'N/A', mono: true },
                    { label: isAmharic ? 'የስራ ዘርፍ' : 'Business Type', value: viewRecord.data?.businessType || '—' },
                    { label: isAmharic ? 'ቦታ / አድራሻ' : 'Location', value: viewRecord.data?.location || viewRecord.data?.address?.city || '—' },
                    { label: isAmharic ? 'የክፍያ ሁኔታ' : 'Payment Terms', value: viewRecord.data?.paymentTerms || 'Credit - 30 days' },
                    { label: isAmharic ? 'የእቃ መግለጫ' : 'Item Description', value: viewRecord.data?.itemDescription || '—', span: 2 },
                    { label: isAmharic ? 'ማስታወሻ' : 'Notes', value: viewRecord.data?.notes || '—', span: 2 }
                  ]
                }
              ]
            : viewRecord?.type === 'credit'
            ? [
                {
                  title: isAmharic ? 'የብድር ሰነድ መረጃ' : 'Credit Bill Details',
                  fields: [
                    { label: isAmharic ? 'የብድር ኮድ' : 'Bill Code', value: viewRecord.data?.transactionCode || viewRecord.data?.creditCode || 'CTX', mono: true },
                    { label: isAmharic ? 'አቅራቢ' : 'Supplier', value: viewRecord.data?.supplierId?.name || 'Vendor', bold: true },
                    { label: 'GRV', value: viewRecord.data?.grvId?.grvCode || 'Delivered', mono: true },
                    { label: isAmharic ? 'የዕቃ ስም' : 'Item Name', value: formatGrvItems(viewRecord.data?.grvId), span: 2 },
                    { label: isAmharic ? 'ቀን' : 'Bill Date', value: viewRecord.data?.transactionDate ? new Date(viewRecord.data.transactionDate).toLocaleDateString() : 'N/A', mono: true },
                    { label: isAmharic ? 'ጠቅላላ ደረሰኝ' : 'Total Invoiced', value: `ETB ${getCreditMetrics(viewRecord.data).total.toLocaleString()}`, mono: true, hidden: !canViewFinancials },
                    { label: isAmharic ? 'የተከፈለ' : 'Paid So Far', value: `ETB ${getCreditMetrics(viewRecord.data).paid.toLocaleString()}`, mono: true, className: 'text-emerald-400', hidden: !canViewFinancials },
                    { label: isAmharic ? 'ቀሪ ዕዳ' : 'Remaining Balance', value: `ETB ${getCreditMetrics(viewRecord.data).remaining.toLocaleString()}`, mono: true, bold: true, className: 'text-amber-500', hidden: !canViewFinancials },
                    { label: isAmharic ? 'የክፍያ ሂደት' : 'Progress', value: `${getCreditMetrics(viewRecord.data).pct}%`, mono: true, hidden: !canViewFinancials },
                    { label: isAmharic ? 'መግለጫ' : 'Description / Notes', value: viewRecord.data?.description || viewRecord.data?.notes || '—', span: 2 }
                  ]
                }
              ]
            : viewRecord?.type === 'payment'
            ? [
                {
                  title: isAmharic ? 'የክፍያ ዝርዝር' : 'Payment Transaction Details',
                  fields: [
                    { label: isAmharic ? 'የክፍያ ኮድ' : 'Payment Code', value: viewRecord.data?.paymentCode || 'PAY', mono: true },
                    { label: isAmharic ? 'የክፍያ ቀን' : 'Payment Date', value: new Date(viewRecord.data?.paymentDate || viewRecord.data?.createdAt).toLocaleString(), mono: true },
                    { label: isAmharic ? 'አቅራቢ' : 'Supplier', value: viewRecord.data?.supplierId?.name || 'Vendor', bold: true },
                    { label: isAmharic ? 'የብድር ኮድ' : 'Linked Bill', value: viewRecord.data?.creditTransactionId?.transactionCode || '—', mono: true },
                    { label: isAmharic ? 'የዕቃ ስም' : 'Item Name', value: formatGrvItems(viewRecord.data?.creditTransactionId?.grvId), span: 2 },
                    { label: isAmharic ? 'የክፍያ ዘዴ' : 'Method', value: viewRecord.data?.paymentMethod?.replace('_', ' ') || '—' },
                    { label: isAmharic ? 'ማጣቀሻ ቁጥር' : 'Reference #', value: viewRecord.data?.referenceNumber || viewRecord.data?.paymentReference || 'N/A', mono: true },
                    { label: isAmharic ? 'የተከፈለ መጠን' : 'Amount Paid', value: `ETB ${Number(viewRecord.data?.amount || 0).toLocaleString()}`, mono: true, bold: true, className: 'text-emerald-400', hidden: !canViewFinancials },
                    { label: isAmharic ? 'የብድር ቀሪ' : 'Bill Remaining Balance', value: `ETB ${Number(viewRecord.data?.creditTransactionId?.balance ?? 0).toLocaleString()}`, mono: true, className: 'text-amber-500', hidden: !canViewFinancials },
                    { label: isAmharic ? 'ማስታወሻ' : 'Notes', value: viewRecord.data?.notes || '—', span: 2 }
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
          entityType={evidenceTarget.entityType}
          entityId={evidenceTarget.id}
          entityTitle={evidenceTarget.title}
        />
      )}
    </div>
  );
}
