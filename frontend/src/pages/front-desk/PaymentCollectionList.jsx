import React, { useState, useEffect } from 'react';
import { Banknote, Plus, CheckCircle2, X, Search, Eye } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import TablePagination from '../../components/common/TablePagination';
import EvidenceButton from '../../components/common/EvidenceButton';
import useSearchPagination from '../../hooks/useSearchPagination';
import { paymentCollectionService, invoiceService } from '../../services/billingCreditService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function PaymentCollectionList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [collections, setCollections] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isCollectOpen, setIsCollectOpen] = useState(false);
  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer_cbe');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [viewItem, setViewItem] = useState(null);

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [colRes, invRes] = await Promise.allSettled([
        paymentCollectionService.getPaymentCollections({ limit: 100 }),
        invoiceService.getInvoices({ limit: 100 })
      ]);
      if (colRes.status === 'fulfilled' && colRes.value?.success) {
        setCollections(colRes.value.data || []);
      }
      if (invRes.status === 'fulfilled' && invRes.value?.success) {
        setInvoices(invRes.value.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCollect = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const selectedInv = invoices.find((i) => i._id === invoiceId);
      const balance = Number(
        selectedInv?.outstandingBalance ?? selectedInv?.balanceDue ?? selectedInv?.pricingBreakdown?.grossTotalAmount ?? selectedInv?.totalAmount ?? 0
      );
      const amt = Number(amount);
      const isBankTransfer = ['bank_transfer_cbe', 'bank_transfer_awash', 'bank_transfer_other'].includes(paymentMethod);

      const res = await paymentCollectionService.collectPayment({
        clientOrderId: selectedInv?.clientOrderId?._id || selectedInv?.clientOrderId,
        invoiceId,
        amountPaidETB: amt,
        receiptType: amt >= balance ? 'final_balance_settlement' : 'interim_progress_payment',
        paymentMethod,
        ...(isBankTransfer
          ? {
              electronicTransfer: {
                bankTransactionReference: referenceNumber.trim() || `REF-${Date.now()}`,
                bankName:
                  paymentMethod === 'bank_transfer_cbe'
                    ? 'Commercial Bank of Ethiopia (CBE)'
                    : paymentMethod === 'bank_transfer_awash'
                    ? 'Awash Bank'
                    : 'Other Bank'
              }
            }
          : {})
      });
      if (res.success) {
        setIsCollectOpen(false);
        setInvoiceId('');
        setAmount('');
        setReferenceNumber('');
        fetchAll();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id) => {
    try {
      const res = await paymentCollectionService.verifyPayment(id);
      if (res.success) fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to verify payment');
    }
  };

  const filtered = collections.filter((c) => {
    const isVerified = Boolean(c.verifiedByFinance) || c.status === 'verified' || c.status === 'verified_cleared';
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'verified' && isVerified) ||
      (statusFilter === 'pending' && !isVerified);
    const q = search.trim().toLowerCase();
    const clientName = c.clientId?.displayName || c.clientId?.legalName || c.client?.displayName || '';
    const matchesSearch =
      !q ||
      (c.receiptNumber || '').toLowerCase().includes(q) ||
      clientName.toLowerCase().includes(q) ||
      (c.paymentMethod || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const pag = useSearchPagination(filtered);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Banknote className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የክፍያ አሰባሰብ' : 'Payment Collection'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic ? 'ከደንበኞች የሚሰበሰቡ ክፍያዎችን ይመዝግቡ።' : 'Record and verify client payment collections.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError('');
            setIsCollectOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'ክፍያ መዝግብ' : 'Collect Payment'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90">
          {['all', 'pending', 'verified'].map((st) => (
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
            placeholder="Search receipt # or client..."
            className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs w-64"
          />
        </div>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading payment collections...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No payment collections found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Receipt #</th>
                <th className="py-3.5 px-4">Client</th>
                <th className="py-3.5 px-4">Amount (ETB)</th>
                <th className="py-3.5 px-4">Method</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {pag.paginatedItems.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4 font-black text-[#00ced1]">{c.receiptNumber || c._id?.slice(-6)}</td>
                  <td className="py-3.5 px-4 font-bold">
                    {c.clientId?.displayName || c.clientId?.legalName || c.client?.displayName || 'Client'}
                  </td>
                  <td className="py-3.5 px-4 font-bold font-mono">
                    {Number(c.amountPaidETB ?? c.amount ?? 0).toLocaleString()} ETB
                  </td>
                  <td className="py-3.5 px-4 capitalize">{(c.paymentMethod || '').replace(/_/g, ' ')}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={c.verifiedByFinance ? 'verified' : (c.status || 'pending')} />
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => setViewItem(c)}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <EvidenceButton entityType="PaymentCollection" entityId={c._id} entityTitle={`Payment — ${c.collectionNumber || c.receiptNumber || c._id}`} />
                    {!c.verifiedByFinance && c.status !== 'verified' && (
                      <button
                        type="button"
                        onClick={() => handleVerify(c._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify</span>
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

      {isCollectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">Collect Payment</h2>
              <button type="button" onClick={() => setIsCollectOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCollect} className="p-6 space-y-4 text-xs">
              {error && <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 font-semibold">{error}</div>}
              <div>
                <label className="block font-bold mb-1">Invoice *</label>
                <select
                  required
                  value={invoiceId}
                  onChange={(e) => setInvoiceId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="">-- Select Invoice --</option>
                  {invoices.map((inv) => (
                    <option key={inv._id} value={inv._id}>
                      {inv.invoiceNumber} - {inv.clientId?.displayName || inv.buyerCredentials?.legalCompanyName || inv.client?.displayName || 'Client'} ({Number(inv.outstandingBalance ?? inv.balanceDue ?? inv.pricingBreakdown?.grossTotalAmount ?? inv.totalAmount ?? 0).toLocaleString()} ETB)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Amount (ETB) *</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Method *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="bank_transfer_cbe">Bank Transfer (CBE)</option>
                    <option value="bank_transfer_awash">Bank Transfer (Awash)</option>
                    <option value="bank_transfer_other">Bank Transfer (Other)</option>
                    <option value="telebirr_merchant">Telebirr Merchant</option>
                    <option value="cash_at_counter">Cash</option>
                  </select>
                </div>
              </div>
              {paymentMethod !== 'cash_at_counter' && (
                <div>
                  <label className="block font-bold mb-1">Reference #</label>
                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIsCollectOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {viewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">
                Payment Voucher — {viewItem.receiptNumber || viewItem._id?.slice(-6)}
              </h2>
              <button type="button" onClick={() => setViewItem(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="font-bold text-slate-500 block">Client</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {viewItem.clientId?.displayName || viewItem.clientId?.legalName || viewItem.client?.displayName || 'Client'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500 block">Status</span>
                  <StatusBadge status={viewItem.verifiedByFinance ? 'verified' : (viewItem.status || 'pending')} />
                </div>
                <div>
                  <span className="font-bold text-slate-500 block">Amount Paid</span>
                  <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                    {Number(viewItem.amountPaidETB ?? viewItem.amount ?? 0).toLocaleString()} ETB
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500 block">Date</span>
                  <span className="font-mono">
                    {new Date(viewItem.paymentDate || viewItem.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <div>
                <span className="font-bold text-slate-500">Payment Method:</span>{' '}
                <span className="capitalize font-semibold">{(viewItem.paymentMethod || '').replace(/_/g, ' ')}</span>
              </div>
              {viewItem.receiptType && (
                <div>
                  <span className="font-bold text-slate-500">Receipt Type:</span>{' '}
                  <span className="capitalize">{viewItem.receiptType.replace(/_/g, ' ')}</span>
                </div>
              )}
              {viewItem.electronicTransfer?.bankTransactionReference && (
                <div>
                  <span className="font-bold text-slate-500">Bank Reference:</span>{' '}
                  <span className="font-mono font-bold">{viewItem.electronicTransfer.bankTransactionReference}</span>
                  {viewItem.electronicTransfer.bankName ? ` (${viewItem.electronicTransfer.bankName})` : ''}
                </div>
              )}
              {viewItem.notes && (
                <div>
                  <span className="font-bold text-slate-500">Notes:</span> {viewItem.notes}
                </div>
              )}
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
