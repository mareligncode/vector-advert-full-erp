import React, { useState, useEffect, useMemo } from 'react';
import { FileText, Plus, ArrowRightCircle, Eye, X, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import EvidenceButton from '../../components/common/EvidenceButton';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { invoiceService } from '../../services/billingCreditService';
import { clientOrderService, clientService } from '../../services/frontDeskService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function ProformaList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [proformas, setProformas] = useState([]);
  const [orders, setOrders] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState('order'); // 'order' | 'manual'
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [manualClientId, setManualClientId] = useState('');
  const [manualItems, setManualItems] = useState([
    { id: '1', description: '', quantity: 1, unitPrice: 0 }
  ]);
  const [manualDiscount, setManualDiscount] = useState(0);
  const [manualVatRate, setManualVatRate] = useState(15);
  const [manualWht, setManualWht] = useState(false);
  const [manualPaymentTerms, setManualPaymentTerms] = useState('cash_advance_deposit');
  const [manualDepositPct, setManualDepositPct] = useState(50);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [viewItem, setViewItem] = useState(null);

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [invRes, ordRes, cliRes] = await Promise.allSettled([
        invoiceService.getInvoices({ invoiceType: 'proforma', limit: 100 }),
        clientOrderService.getClientOrders({ limit: 100 }),
        clientService.getClients({ limit: 100 })
      ]);
      if (invRes.status === 'fulfilled' && invRes.value?.success) {
        const list = invRes.value.data || [];
        setProformas(list.filter((i) => i.invoiceType === 'proforma'));
      }
      if (ordRes.status === 'fulfilled' && ordRes.value?.success) {
        setOrders(ordRes.value.data || []);
      }
      if (cliRes.status === 'fulfilled' && cliRes.value?.success) {
        setClients(cliRes.value.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const selectedOrder = useMemo(
    () => orders.find((o) => o._id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const manualMath = useMemo(() => {
    const subtotal = manualItems.reduce((sum, it) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const uPrice = Math.max(0, Number(it.unitPrice) || 0);
      return sum + qty * uPrice;
    }, 0);
    const discount = Math.min(subtotal, Math.max(0, Number(manualDiscount) || 0));
    const taxable = Math.max(0, subtotal - discount);
    const vatRate = Math.max(0, Number(manualVatRate) || 0);
    const vat = Math.round(taxable * (vatRate / 100) * 100) / 100;
    const wht = manualWht ? Math.round(taxable * 0.02 * 100) / 100 : 0;
    const grandTotal = Math.round((taxable + vat) * 100) / 100;
    const depositPct = Math.max(0, Math.min(100, Number(manualDepositPct) || 50));
    const depositReq = Math.round(grandTotal * (depositPct / 100) * 100) / 100;
    return { subtotal, discount, taxable, vatRate, vat, wht, grandTotal, depositPct, depositReq };
  }, [manualItems, manualDiscount, manualVatRate, manualWht, manualDepositPct]);

  const handleAddManualItem = () => {
    setManualItems((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, description: '', quantity: 1, unitPrice: 0 }
    ]);
  };

  const handleRemoveManualItem = (id) => {
    setManualItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleUpdateManualItem = (id, field, value) => {
    setManualItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, [field]: value } : it))
    );
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');

      let res;
      if (createMode === 'order') {
        if (!selectedOrderId) {
          setError('Please select a client order');
          setSubmitting(false);
          return;
        }
        res = await invoiceService.createInvoiceFromOrder({
          clientOrderId: selectedOrderId,
          documentType: 'proforma',
          notes: notes.trim() || undefined
        });
      } else {
        if (!manualClientId) {
          setError('Please select a client');
          setSubmitting(false);
          return;
        }
        if (manualItems.some((it) => !it.description.trim())) {
          setError('Each line item must have a description');
          setSubmitting(false);
          return;
        }
        res = await invoiceService.createManualInvoice({
          clientId: manualClientId,
          invoiceType: 'proforma',
          lineItems: manualItems.map((it) => ({
            description: it.description.trim(),
            quantity: Math.max(1, Number(it.quantity) || 1),
            unitPrice: Math.max(0, Number(it.unitPrice) || 0)
          })),
          discountAmount: manualMath.discount,
          vatRate: manualMath.vatRate,
          withholdingTaxApplicable: manualWht,
          paymentTermType:
            manualPaymentTerms === 'credit_approved_account'
              ? 'net_30_days'
              : 'immediate_due_on_receipt',
          advanceDepositRequiredPercentage:
            manualPaymentTerms === 'cash_advance_deposit' ? manualMath.depositPct : 100,
          notes: notes.trim() || undefined
        });
      }

      if (res.success) {
        setIsCreateOpen(false);
        setSelectedOrderId('');
        setManualClientId('');
        setManualItems([{ id: '1', description: '', quantity: 1, unitPrice: 0 }]);
        setManualDiscount(0);
        setNotes('');
        fetchAll();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create proforma');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvert = async (id) => {
    try {
      const res = await invoiceService.convertProforma(id);
      if (res.success) fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to convert proforma');
    }
  };

  const filtered = proformas.filter((p) => {
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      (p.invoiceNumber || '').toLowerCase().includes(q) ||
      (p.client?.displayName || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const pag = useSearchPagination(filtered);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'ፕሮፎርማ' : 'Proforma'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic ? 'የደንበኛ ፕሮፎርማ ደረሰኞችን ያስተዳድሩ።' : 'Manage client proforma invoices and convert them to commercial invoices.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError('');
            setIsCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'አዲስ ፕሮፎርማ' : 'New Proforma'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90">
          {['all', 'draft', 'issued', 'converted', 'cancelled'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search proforma # or client..."
            className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs w-64"
          />
        </div>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading proformas...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No proforma invoices found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Proforma #</th>
                <th className="py-3.5 px-4">Client</th>
                <th className="py-3.5 px-4">Total (ETB)</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {pag.paginatedItems.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4 font-black text-[#00ced1]">{p.invoiceNumber || p._id?.slice(-6)}</td>
                  <td className="py-3.5 px-4 font-bold">
                    {p.clientId?.displayName || p.buyerCredentials?.legalCompanyName || p.client?.displayName || 'Client'}
                  </td>
                  <td className="py-3.5 px-4 font-bold font-mono">
                    {Number(p.pricingBreakdown?.grossTotalAmount ?? p.totalAmount ?? 0).toLocaleString()} ETB
                  </td>
                  <td className="py-3.5 px-4">
                    {(() => {
                      const st = (p.status || 'draft').toLowerCase();
                      const styles = {
                        issued: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
                        draft: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
                        converted: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                        paid: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                        partially_paid: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
                        overdue: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
                        cancelled: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                      };
                      const cls = styles[st] || 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30';
                      return (
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${cls}`}>
                          {st.replace(/_/g, ' ')}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-1.5">
                    <EvidenceButton entityType="Invoice" entityId={p._id} entityTitle={`Proforma — ${p.invoiceNumber || p._id}`} />
                    <button
                      type="button"
                      onClick={() => setViewItem(p)}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    {p.status !== 'converted' && p.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleConvert(p._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-bold cursor-pointer"
                      >
                        <ArrowRightCircle className="w-3.5 h-3.5" />
                        <span>Convert</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && (
          <div className="px-4 pb-4">
            <TablePagination
              totalItems={pag.totalItems}
              page={pag.page}
              rowsPerPage={pag.rowsPerPage}
              onPageChange={pag.setPage}
              onRowsPerPageChange={pag.setRowsPerPage}
            />
          </div>
        )}
      </div>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 className="font-black text-base">
                {isAmharic ? 'አዲስ ፕሮፎርማ ይፍጠሩ' : 'Create Proforma Invoice'}
              </h2>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 2 Creation Mode Tabs */}
            <div className="px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex gap-2 shrink-0 text-xs">
              <button
                type="button"
                onClick={() => { setCreateMode('order'); setError(''); }}
                className={`px-4 py-2 rounded-t-xl font-bold border-b-2 transition-colors cursor-pointer ${
                  createMode === 'order'
                    ? 'border-[#00ced1] text-[#00ced1] bg-[#00ced1]/5'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                1. {isAmharic ? 'ካለው ትዕዛዝ (From Existing Order)' : 'From Existing Order'}
              </button>
              <button
                type="button"
                onClick={() => { setCreateMode('manual'); setError(''); }}
                className={`px-4 py-2 rounded-t-xl font-bold border-b-2 transition-colors cursor-pointer ${
                  createMode === 'manual'
                    ? 'border-[#00ced1] text-[#00ced1] bg-[#00ced1]/5'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                2. {isAmharic ? 'በእጅ ማስገባት (Manual Items & Pricing)' : 'Manual Items & Pricing'}
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
              {error && <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 font-semibold">{error}</div>}

              {createMode === 'order' ? (
                <>
                  <div>
                    <label className="block font-bold mb-1">Client Order *</label>
                    <select
                      required
                      value={selectedOrderId}
                      onChange={(e) => setSelectedOrderId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold"
                    >
                      <option value="">-- Select Client Order --</option>
                      {orders.map((o) => (
                        <option key={o._id} value={o._id}>
                          {o.orderNumber} - {o.clientId?.displayName || o.client?.displayName || o.projectTitle || 'Order'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Item & Price Calculation Proof */}
                  {selectedOrder && (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-slate-900 dark:text-white">
                          {isAmharic ? 'የትዕዛዝ እቃዎች እና የዋጋ ስሌት ማረጋገጫ' : 'Order Items & Price Calculation Proof'}
                        </span>
                        <span className="font-mono text-[11px] text-[#00ced1] font-bold">
                          {selectedOrder.orderNumber}
                        </span>
                      </div>

                      <div className="divide-y divide-slate-200 dark:divide-slate-700/60 border border-slate-200 dark:border-slate-700/60 rounded-xl overflow-hidden bg-white dark:bg-[#0e1626]">
                        {(selectedOrder.requestedItems || []).map((item, idx) => {
                          const qty = Number(item.quantity) || 1;
                          const uPrice = Number(item.unitPrice) || 0;
                          const lineTotal = Number(item.totalPrice) || qty * uPrice;
                          return (
                            <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-slate-800 dark:text-slate-200">
                                  {idx + 1}. {item.itemTitle || item.productCategory || 'Sign Item'}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  {qty} × {uPrice.toLocaleString()} ETB
                                </div>
                              </div>
                              <div className="font-mono font-bold text-slate-900 dark:text-white">
                                {lineTotal.toLocaleString()} ETB
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5 pt-1 text-xs">
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>Subtotal:</span>
                          <span className="font-mono">{Number(selectedOrder.commercial?.subtotal || 0).toLocaleString()} ETB</span>
                        </div>
                        {Number(selectedOrder.commercial?.discountAmount || 0) > 0 && (
                          <div className="flex justify-between text-rose-500">
                            <span>Discount:</span>
                            <span className="font-mono">-{Number(selectedOrder.commercial.discountAmount).toLocaleString()} ETB</span>
                          </div>
                        )}
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>Taxable Amount:</span>
                          <span className="font-mono">{Number(selectedOrder.commercial?.taxableAmount || 0).toLocaleString()} ETB</span>
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>VAT ({selectedOrder.commercial?.vatRatePercentage ?? 15}%):</span>
                          <span className="font-mono">+{Number(selectedOrder.commercial?.vatAmount || 0).toLocaleString()} ETB</span>
                        </div>
                        {selectedOrder.commercial?.withholdingTaxApplicable && (
                          <div className="flex justify-between text-indigo-400">
                            <span>Withholding Tax (2%):</span>
                            <span className="font-mono">-{Number(selectedOrder.commercial?.withholdingTaxAmount || 0).toLocaleString()} ETB</span>
                          </div>
                        )}
                        <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between font-black text-sm text-slate-900 dark:text-white">
                          <span>Grand Total (Inc. VAT):</span>
                          <span className="font-mono text-[#00ced1]">{Number(selectedOrder.commercial?.grandTotal || 0).toLocaleString()} ETB</span>
                        </div>
                        {selectedOrder.commercial?.paymentTermsType === 'cash_advance_deposit' && (
                          <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex justify-between font-bold text-emerald-600 dark:text-emerald-400">
                            <span>Required Advance Deposit ({selectedOrder.commercial?.advanceDepositRequiredPercentage ?? 50}%):</span>
                            <span className="font-mono">{Number(selectedOrder.commercial?.advanceDepositAmountRequired || 0).toLocaleString()} ETB</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-bold mb-1">Client *</label>
                    <select
                      required
                      value={manualClientId}
                      onChange={(e) => setManualClientId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold"
                    >
                      <option value="">-- Select Client --</option>
                      {clients.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.displayName} {c.legalName ? `(${c.legalName})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Manual Line Items */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-700 dark:text-slate-300">
                        Line Items *
                      </label>
                      <button
                        type="button"
                        onClick={handleAddManualItem}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] font-bold hover:bg-[#00ced1]/25 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Item</span>
                      </button>
                    </div>

                    <div className="space-y-2">
                      {manualItems.map((item, idx) => {
                        const lineTotal = (Math.max(1, Number(item.quantity) || 1)) * (Math.max(0, Number(item.unitPrice) || 0));
                        return (
                          <div key={item.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 grid grid-cols-12 gap-2 items-end">
                            <div className="col-span-12 sm:col-span-5">
                              <label className="block text-[11px] text-slate-500 mb-1">Item #{idx + 1} Description *</label>
                              <input
                                type="text"
                                required
                                value={item.description}
                                onChange={(e) => handleUpdateManualItem(item.id, 'description', e.target.value)}
                                placeholder="e.g. 3D Acrylic Channel Letters"
                                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626]"
                              />
                            </div>
                            <div className="col-span-4 sm:col-span-2">
                              <label className="block text-[11px] text-slate-500 mb-1">Qty *</label>
                              <input
                                type="number"
                                min="1"
                                required
                                value={item.quantity}
                                onChange={(e) => handleUpdateManualItem(item.id, 'quantity', e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono"
                              />
                            </div>
                            <div className="col-span-5 sm:col-span-3">
                              <label className="block text-[11px] text-slate-500 mb-1">Unit Price (ETB) *</label>
                              <input
                                type="number"
                                min="0"
                                required
                                value={item.unitPrice}
                                onChange={(e) => handleUpdateManualItem(item.id, 'unitPrice', e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono"
                              />
                            </div>
                            <div className="col-span-3 sm:col-span-2 flex items-center justify-between gap-1 pb-1">
                              <span className="font-mono font-bold text-[11px] truncate">{lineTotal.toLocaleString()}</span>
                              {manualItems.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveManualItem(item.id)}
                                  className="text-rose-500 hover:text-rose-600 font-bold text-[11px] cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Manual Pricing Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Discount (ETB)</label>
                      <input
                        type="number"
                        min="0"
                        value={manualDiscount}
                        onChange={(e) => setManualDiscount(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">VAT (%)</label>
                      <input
                        type="number"
                        min="0"
                        value={manualVatRate}
                        onChange={(e) => setManualVatRate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Payment Terms</label>
                      <select
                        value={manualPaymentTerms}
                        onChange={(e) => setManualPaymentTerms(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold"
                      >
                        <option value="cash_advance_deposit">Cash Advance Deposit</option>
                        <option value="credit_approved_account">Credit Approved Account</option>
                        <option value="100_percent_prepayment">100% Full Prepayment</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={manualWht}
                        onChange={(e) => setManualWht(e.target.checked)}
                        className="w-4 h-4 rounded-sm accent-[#00ced1]"
                      />
                      <span>Apply 2% Withholding Tax</span>
                    </label>
                    {manualPaymentTerms === 'cash_advance_deposit' && (
                      <div className="flex items-center gap-2">
                        <label className="font-bold">Advance Deposit (%):</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={manualDepositPct}
                          onChange={(e) => setManualDepositPct(e.target.value)}
                          className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-bold"
                        />
                      </div>
                    )}
                  </div>

                  {/* Manual Price Calculation Proof */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Subtotal:</span>
                      <span className="font-mono">{manualMath.subtotal.toLocaleString()} ETB</span>
                    </div>
                    {manualMath.discount > 0 && (
                      <div className="flex justify-between text-rose-500">
                        <span>Discount:</span>
                        <span className="font-mono">-{manualMath.discount.toLocaleString()} ETB</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>VAT ({manualMath.vatRate}%):</span>
                      <span className="font-mono">+{manualMath.vat.toLocaleString()} ETB</span>
                    </div>
                    {manualWht && (
                      <div className="flex justify-between text-indigo-400">
                        <span>Withholding Tax (2%):</span>
                        <span className="font-mono">-{manualMath.wht.toLocaleString()} ETB</span>
                      </div>
                    )}
                    <div className="border-t border-slate-200 dark:border-slate-700 pt-1.5 flex justify-between font-black text-sm text-slate-900 dark:text-white">
                      <span>Grand Total (Inc. VAT):</span>
                      <span className="font-mono text-[#00ced1]">{manualMath.grandTotal.toLocaleString()} ETB</span>
                    </div>
                    {manualPaymentTerms === 'cash_advance_deposit' && (
                      <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex justify-between font-bold text-emerald-600 dark:text-emerald-400">
                        <span>Required Advance Deposit ({manualMath.depositPct}%):</span>
                        <span className="font-mono">{manualMath.depositReq.toLocaleString()} ETB</span>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div>
                <label className="block font-bold mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer disabled:opacity-50">
                  {submitting ? 'Creating...' : 'Create Proforma'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 className="font-black text-base">{viewItem.invoiceNumber || 'Proforma Details'}</h2>
              <button type="button" onClick={() => setViewItem(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="font-bold text-slate-500 block">Client</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {viewItem.clientId?.displayName || viewItem.buyerCredentials?.legalCompanyName || viewItem.client?.displayName || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500 block">Status</span>
                  <StatusBadge status={viewItem.status} />
                </div>
              </div>

              {/* Line Items */}
              {Array.isArray(viewItem.lineItems) && viewItem.lineItems.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-500 uppercase text-[11px]">Line Items</div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-[#152238]/60">
                    {viewItem.lineItems.map((it, idx) => (
                      <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {idx + 1}. {it.description || 'Item'}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {Number(it.quantity || 1)} × {Number(it.unitPrice || 0).toLocaleString()} ETB
                          </div>
                        </div>
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {Number(it.totalPrice ?? (Number(it.quantity || 1) * Number(it.unitPrice || 0))).toLocaleString()} ETB
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pricing Calculations */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-bold text-slate-500 uppercase text-[11px] mb-1">Pricing Calculations</div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Subtotal:</span>
                  <span className="font-mono">{Number(viewItem.pricingBreakdown?.subtotal ?? 0).toLocaleString()} ETB</span>
                </div>
                {Number(viewItem.pricingBreakdown?.discountAmount || 0) > 0 && (
                  <div className="flex justify-between text-rose-500">
                    <span>Discount:</span>
                    <span className="font-mono">-{Number(viewItem.pricingBreakdown.discountAmount).toLocaleString()} ETB</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Taxable Amount:</span>
                  <span className="font-mono">{Number(viewItem.pricingBreakdown?.taxableAmount ?? 0).toLocaleString()} ETB</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>VAT ({viewItem.pricingBreakdown?.vatRate ?? 15}%):</span>
                  <span className="font-mono">+{Number(viewItem.pricingBreakdown?.vatAmount ?? 0).toLocaleString()} ETB</span>
                </div>
                {viewItem.pricingBreakdown?.withholdingTaxApplicable && (
                  <div className="flex justify-between text-indigo-400">
                    <span>Withholding Tax ({viewItem.pricingBreakdown?.withholdingTaxRate ?? 2}%):</span>
                    <span className="font-mono">-{Number(viewItem.pricingBreakdown?.withholdingTaxAmount ?? 0).toLocaleString()} ETB</span>
                  </div>
                )}
                <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between font-black text-sm text-slate-900 dark:text-white">
                  <span>Grand Total (Inc. VAT):</span>
                  <span className="font-mono text-[#00ced1]">
                    {Number(viewItem.pricingBreakdown?.grossTotalAmount ?? viewItem.totalAmount ?? 0).toLocaleString()} ETB
                  </span>
                </div>
                {Number(viewItem.pricingBreakdown?.advanceDepositAmountRequired || 0) > 0 && (
                  <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex justify-between font-bold text-emerald-600 dark:text-emerald-400">
                    <span>Required Advance Deposit ({viewItem.pricingBreakdown?.advanceDepositRequiredPercentage ?? 50}%):</span>
                    <span className="font-mono">{Number(viewItem.pricingBreakdown.advanceDepositAmountRequired).toLocaleString()} ETB</span>
                  </div>
                )}
              </div>

              {viewItem.notes && <div><span className="font-bold text-slate-500">Notes:</span> {viewItem.notes}</div>}
              <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setViewItem(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
