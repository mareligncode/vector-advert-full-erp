import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Gavel,
  Search,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  X,
  ArrowLeft,
  Building2
} from 'lucide-react';
import api from '../../services/api';

export default function PublicTendersPage() {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedAuction, setSelectedAuction] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [bidForm, setBidForm] = useState({
    supplierName: '',
    supplierEmail: '',
    supplierPhone: '',
    totalAmount: '',
    deliveryTime: 7,
    notes: ''
  });

  const fetchPublicAuctions = async () => {
    try {
      setLoading(true);
      const res = await api.get('/procurement/public/auctions');
      setAuctions(res.data?.data || []);
    } catch (err) {
      setErrorMsg('Failed to load open tenders & auctions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPublicAuctions();
  }, []);

  const filtered = auctions.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.auctionTitle?.toLowerCase().includes(q) ||
      a.auctionCode?.toLowerCase().includes(q) ||
      a.description?.toLowerCase().includes(q)
    );
  });

  const handleSubmitBid = async (e) => {
    e.preventDefault();
    if (!selectedAuction) return;
    try {
      setSubmitting(true);
      setErrorMsg('');
      await api.post(`/procurement/public/auctions/${selectedAuction._id}/bids`, bidForm);
      setSuccessMsg(`Your bid for "${selectedAuction.auctionTitle}" has been submitted!`);
      setSelectedAuction(null);
      setBidForm({
        supplierName: '',
        supplierEmail: '',
        supplierPhone: '',
        totalAmount: '',
        deliveryTime: 7,
        notes: ''
      });
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit bid');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0e1626]/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Gavel className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight">Public Tenders &amp; Auctions</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Open procurement tenders &amp; vendor bidding portal
              </p>
            </div>
          </div>

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#00ced1] hover:text-[#00ced1] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Staff Login</span>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {successMsg && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 flex items-center gap-2 text-sm font-semibold">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search open tenders by title or code..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#00ced1]"
          />
        </div>

        {/* Auctions List */}
        {loading ? (
          <div className="text-center py-16 text-sm text-slate-500">Loading open tenders...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-[#0e1626] rounded-2xl border border-slate-200 dark:border-slate-800">
            <Gavel className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              No open tenders or auctions available right now.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map((auc) => (
              <div
                key={auc._id}
                className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#00ced1] bg-[#00ced1]/10 px-2.5 py-0.5 rounded-full">
                      {auc.auctionCode}
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                      {auc.status}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {auc.auctionTitle}
                  </h2>

                  {auc.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {auc.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                      Reserve Budget: <span className="font-mono text-[#00ced1]">ETB {Number(auc.estimatedBudget || 0).toLocaleString()}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-500" />
                      Closing: {auc.endDate ? new Date(auc.endDate).toLocaleDateString() : 'Open'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-400" />
                      Published: {new Date(auc.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setSelectedAuction(auc);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-sm hover:opacity-95 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Submit Bid / Quotation</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Submit Bid Modal */}
      {selectedAuction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Submit Bid: {selectedAuction.auctionCode}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{selectedAuction.auctionTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAuction(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBid} className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Company / Supplier Name *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={bidForm.supplierName}
                    onChange={(e) => setBidForm({ ...bidForm, supplierName: e.target.value })}
                    placeholder="e.g. Ethio Print & Media Supplies"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={bidForm.supplierEmail}
                    onChange={(e) => setBidForm({ ...bidForm, supplierEmail: e.target.value })}
                    placeholder="vendor@company.com"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={bidForm.supplierPhone}
                    onChange={(e) => setBidForm({ ...bidForm, supplierPhone: e.target.value })}
                    placeholder="+251 9..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Total Bid Amount (ETB) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={bidForm.totalAmount}
                    onChange={(e) => setBidForm({ ...bidForm, totalAmount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Delivery Time (Days) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={bidForm.deliveryTime}
                    onChange={(e) => setBidForm({ ...bidForm, deliveryTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Notes / Specifications
                </label>
                <textarea
                  rows={2}
                  value={bidForm.notes}
                  onChange={(e) => setBidForm({ ...bidForm, notes: e.target.value })}
                  placeholder="Optional payment terms, warranty, or delivery notes..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-700 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAuction(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Bid'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
