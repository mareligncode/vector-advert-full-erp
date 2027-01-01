import React, { useState, useEffect } from 'react';
import { Receipt, Plus, Eye, X, Search, Truck, Banknote } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import TablePagination from '../../components/common/TablePagination';
import EvidenceButton from '../../components/common/EvidenceButton';
import useSearchPagination from '../../hooks/useSearchPagination';
import { invoiceService, paymentCollectionService } from '../../services/billingCreditService';
import { clientOrderService } from '../../services/frontDeskService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function InvoiceList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [invoices, setInvoices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [viewItem, setViewItem] = useState(null);
  const [viewPayments, setViewPayments] = useState([]);
  const [viewPaymentsLoading, setViewPaymentsLoading] = useState(false);

  const [collectTarget, setCollectTarget] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('bank_transfer_cbe');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [invRes, ordRes] = await Promise.allSettled([
        invoiceService.getInvoices({ invoiceType: 'tax_invoice', limit: 100 }),
        clientOrderService.getClientOrders({ limit: 100 })
      ]);
      if (invRes.status === 'fulfilled' && invRes.value?.success) {
        const list = invRes.value.data || [];
        setInvoices(list.filter((i) => i.invoiceType === 'tax_invoice'));
      }
      if (ordRes.status === 'fulfilled' && ordRes.value?.success) {
        setOrders(ordRes.value.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!selectedOrderId) return;
    try {
      setSubmitting(true);
      setError('');
      const res = await invoiceService.createInvoiceFromOrder({
        clientOrderId: selectedOrderId,
        invoiceType: 'tax_invoice',
        notes: notes.trim() || undefined
      });
      if (res.success) {
        setIsCreateOpen(false);
        setSelectedOrderId('');
        setNotes('');
        fetchAll();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create invoice');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDispatchCredit = async (id) => {
    try {
      const res = await invoiceService.dispatchOnCredit(id);
      if (res.success) fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to dispatch on credit');
    }
  };

  const handleCancel = async (id) => {
    try {
      const res = await invoiceService.cancelInvoice(id, { reason: 'Cancelled via Front Desk' });
      if (res.success) fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel invoice');
    }
  };

  const openViewModal = async (inv) => {
    setViewItem(inv);
    setViewPayments([]);
    try {
      setViewPaymentsLoading(true);
      const res = await paymentCollectionService.getPaymentCollections({ invoiceId: inv._id, limit: 50 });
      if (res?.success) {
        setViewPayments(res.data || []);
      }
    } catch {
      setViewPayments([]);
    } finally {
      setViewPaymentsLoading(false);
    }
  };

  const openCollectModal = (inv) => {
    const balance = Number(
      inv.outstandingBalance ?? inv.balanceDue ?? inv.pricingBreakdown?.grossTotalAmount ?? inv.totalAmount ?? 0
    );
    setCollectTarget(inv);
    setPayAmount(String(balance));
    setPayMethod('bank_transfer_cbe');
    setPayRef('');
    setPayNotes('');
    setPayError('');
  };

  const handleCollectPayment = async (e) => {
    e.preventDefault();
    if (!collectTarget) return;
    try {
      setPaySubmitting(true);
      setPayError('');
      const balance = Number(
        collectTarget.outstandingBalance ?? collectTarget.balanceDue ?? collectTarget.pricingBreakdown?.grossTotalAmount ?? collectTarget.totalAmount ?? 0
      );
      const amt = Number(payAmount);
      const isBankTransfer = ['bank_transfer_cbe', 'bank_transfer_awash', 'bank_transfer_other'].includes(payMethod);

      const res = await paymentCollectionService.collectPayment({
        clientOrderId: collectTarget.clientOrderId?._id || collectTarget.clientOrderId,
        invoiceId: collectTarget._id,
        amountPaidETB: amt,
        receiptType: amt >= balance ? 'final_balance_settlement' : 'interim_progress_payment',
        paymentMethod: payMethod,
        ...(isBankTransfer
          ? {
              electronicTransfer: {
                bankTransactionReference: payRef.trim() || `REF-${Date.now()}`,
                bankName:
                  payMethod === 'bank_transfer_cbe'
                    ? 'Commercial Bank of Ethiopia (CBE)'
                    : payMethod === 'bank_transfer_awash'
                    ? 'Awash Bank'
                    : 'Other Bank'
              }
            }
          : {}),
        notes: payNotes.trim() || undefined
      });
      if (res.success) {
        setCollectTarget(null);
        fetchAll();
      }
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      setPayError(
        (Array.isArray(apiErrors) && apiErrors.length > 0 ? apiErrors.join(', ') : null) ||
          err.response?.data?.message ||
          'Failed to record payment'
      );
    } finally {
      setPaySubmitting(false);
    }
  };

  const filtered = invoices.filter((inv) => {
    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      (inv.invoiceNumber || '').toLowerCase().includes(q) ||
      (inv.client?.displayName || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const pag = useSearchPagination(filtered);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'ደረሰኝ (Invoice)' : 'Invoice'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic ? 'የደንበኛ ደረሰኞችን ያስተዳድሩ።' : 'Manage commercial invoices, credit dispatch, and billing status.'}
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
          <span>{isAmharic ? 'አዲስ ደረሰኝ' : 'New Invoice'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90">
          {['all', 'draft', 'issued', 'partially_paid', 'fully_paid', 'overdue', 'cancelled'].map((st) => (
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
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice # or client..."
            className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs w-64"
          />
        </div>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading invoices...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No invoices found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Invoice #</th>
                <th className="py-3.5 px-4">Client</th>
                <th className="py-3.5 px-4">Total (ETB)</th>
                <th className="py-3.5 px-4">Balance Due</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {pag.paginatedItems.map((inv) => (
                <tr key={inv._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4 font-black text-[#00ced1]">{inv.invoiceNumber || inv._id?.slice(-6)}</td>
                  <td className="py-3.5 px-4 font-bold">
                    {inv.clientId?.displayName || inv.buyerCredentials?.legalCompanyName || inv.client?.displayName || 'Client'}
                  </td>
                  <td className="py-3.5 px-4 font-bold font-mono">
                    {Number(inv.pricingBreakdown?.grossTotalAmount ?? inv.totalAmount ?? 0).toLocaleString()} ETB
                  </td>
                  <td className="py-3.5 px-4 font-semibold font-mono text-amber-600 dark:text-amber-400">
                    {Number(inv.outstandingBalance ?? inv.balanceDue ?? inv.pricingBreakdown?.grossTotalAmount ?? inv.totalAmount ?? 0).toLocaleString()} ETB
                  </td>
                  <td className="py-3.5 px-4">
                    {(() => {
                      const st = (inv.status || 'draft').toLowerCase();
                      const styles = {
                        issued: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
                        sent_to_client: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
                        draft: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
                        fully_paid: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                        credit_settled: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                        paid: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                        partially_paid: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
                        overdue: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
                        cancelled: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
                        bad_debt_write_off: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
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
                    <button
                      type="button"
                      onClick={() => openViewModal(inv)}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <EvidenceButton entityType="Invoice" entityId={inv._id} entityTitle={`Invoice — ${inv.invoiceNumber || inv._id}`} />
                    {Number(inv.outstandingBalance ?? inv.balanceDue ?? inv.pricingBreakdown?.grossTotalAmount ?? inv.totalAmount ?? 0) > 0 &&
                      inv.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => openCollectModal(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          <span>Collect Payment</span>
                        </button>
                      )}
                    {(inv.status === 'draft' || inv.status === 'issued') &&
                      !inv.isCreditDispatched &&
                      Number(inv.outstandingBalance ?? inv.balanceDue ?? inv.pricingBreakdown?.grossTotalAmount ?? inv.totalAmount ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => handleDispatchCredit(inv._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500 text-white font-bold cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Dispatch Credit</span>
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
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">Create Invoice from Order</h2>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs">
              {error && <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 font-semibold">{error}</div>}
              <div>
                <label className="block font-bold mb-1">Client Order *</label>
                <select
                  required
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="">-- Select Client Order --</option>
                  {orders.map((o) => (
                    <option key={o._id} value={o._id}>
                      {o.orderNumber} - {o.client?.displayName || o.title || 'Order'}
                    </option>
                  ))}
                </select>
              </div>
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
                  {submitting ? 'Creating...' : 'Create Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {collectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">Collect Payment — {collectTarget.invoiceNumber}</h2>
              <button type="button" onClick={() => setCollectTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCollectPayment} className="p-6 space-y-4 text-xs">
              {payError && <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 font-semibold">{payError}</div>}

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-800 flex justify-between items-center">
                <span className="font-bold text-slate-500">
                  {collectTarget.clientId?.displayName || collectTarget.buyerCredentials?.legalCompanyName || 'Client'}
                </span>
                <span className="font-mono font-black text-amber-600 dark:text-amber-400">
                  Due: {Number(collectTarget.outstandingBalance ?? collectTarget.balanceDue ?? collectTarget.pricingBreakdown?.grossTotalAmount ?? 0).toLocaleString()} ETB
                </span>
              </div>

              <div>
                <label className="block font-bold mb-1">Amount Paid (ETB) *</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Payment Method *</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold"
                >
                  <option value="bank_transfer_cbe">Bank Transfer (CBE)</option>
                  <option value="bank_transfer_awash">Bank Transfer (Awash)</option>
                  <option value="bank_transfer_other">Bank Transfer (Other)</option>
                  <option value="telebirr_merchant">Telebirr Merchant</option>
                  <option value="cash_at_counter">Cash</option>
                </select>
              </div>

              {payMethod !== 'cash_at_counter' && (
                <div>
                  <label className="block font-bold mb-1">Transaction / Receipt Reference</label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="e.g. FT261204..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setCollectTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={paySubmitting} className="px-5 py-2 rounded-xl bg-emerald-500 text-white font-black cursor-pointer disabled:opacity-50">
                  {paySubmitting ? 'Saving...' : 'Record Payment'}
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
              <h2 className="font-black text-base">{viewItem.invoiceNumber || 'Invoice Details'}</h2>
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
                <div>
                  <span className="font-bold text-slate-500 block">Total Paid</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {Number(viewItem.totalPaidAmount || 0).toLocaleString()} ETB
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500 block">Balance Due</span>
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                    {Number(viewItem.outstandingBalance ?? viewItem.balanceDue ?? viewItem.pricingBreakdown?.grossTotalAmount ?? 0).toLocaleString()} ETB
                  </span>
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
              </div>

              {/* Payment Timeline */}
              {(viewPaymentsLoading || viewPayments.length > 0) && (
                <div className="space-y-2">
                  <div className="font-bold text-slate-500 uppercase text-[11px]">Payment Timeline</div>
                  {viewPaymentsLoading ? (
                    <div className="text-[11px] text-slate-400">Loading payments...</div>
                  ) : (
                    <div className="space-y-2 border-l-2 border-emerald-500/40 pl-3 ml-1">
                      {viewPayments.map((pay) => (
                        <div key={pay._id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {pay.receiptNumber || 'Payment'} — {Number(pay.amountPaidETB || 0).toLocaleString()} ETB
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {(pay.paymentMethod || '').replace(/_/g, ' ')} • {new Date(pay.paymentDate || pay.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                          <StatusBadge status={pay.status || 'pending_verification'} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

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
