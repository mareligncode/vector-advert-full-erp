import React, { useState, useEffect, useMemo } from 'react';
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
  Building2,
  FileText,
  Upload,
  Trash2,
  ShieldCheck,
  DollarSign,
  Truck,
  Paperclip
} from 'lucide-react';
import api from '../../services/api';

const DOCUMENT_TYPES = [
  'Trade License',
  'TIN Certificate',
  'VAT Registration Certificate',
  'Technical Proposal',
  'Financial Offer / Proforma Invoice',
  'Bid Security / CPO',
  'Company Profile',
  'Reference / Experience Letter',
  'Other Supporting Document'
];

const BUSINESS_TYPES = [
  'Importer',
  'Manufacturer',
  'Wholesaler',
  'Distributor',
  'Retailer',
  'Service Provider',
  'Contractor',
  'Other'
];

const PAYMENT_TERMS_OPTIONS = [
  '100% After Delivery & Inspection',
  '30% Advance / 70% Upon Delivery',
  '50% Advance / 50% Upon Delivery',
  'Credit - 15 Days',
  'Credit - 30 Days',
  'Credit - 45 Days',
  'Credit - 60 Days',
  'Letter of Credit (LC)',
  'Other (Specify in Notes)'
];

const createInitialBidForm = () => ({
  supplierName: '',
  contactPerson: '',
  businessType: '',
  supplierEmail: '',
  supplierPhone: '',
  companyAddress: '',
  tinNumber: '',
  businessLicenseNumber: '',
  vatRegistered: false,
  vatNumber: '',
  currency: 'ETB',
  subtotal: '',
  discountAmount: 0,
  taxRate: 15,
  deliveryCost: 0,
  bidBondAmount: 0,
  totalAmount: '',
  bidValidityDays: 30,
  deliveryTime: 7,
  deliveryLocation: 'Addis Ababa — Vector Advertising Main Warehouse',
  paymentTerms: '100% After Delivery & Inspection',
  warrantyTerms: '',
  technicalSpecs: '',
  notes: ''
});

const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function PublicTendersPage() {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedAuction, setSelectedAuction] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [bidForm, setBidForm] = useState(createInitialBidForm());
  const [documents, setDocuments] = useState([]);
  const [docDraftType, setDocDraftType] = useState(DOCUMENT_TYPES[0]);
  const [docDraftDesc, setDocDraftDesc] = useState('');

  const fetchPublicAuctions = async () => {
    try {
      setLoading(true);
      const res = await api.get('/procurement/public/auctions');
      setAuctions(res.data?.data || []);
    } catch {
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

  const pricing = useMemo(() => {
    const subtotal = Number(bidForm.subtotal || 0);
    const discount = Number(bidForm.discountAmount || 0);
    const taxRate = Number(bidForm.taxRate || 0);
    const deliveryCost = Number(bidForm.deliveryCost || 0);
    const taxableBase = Math.max(0, subtotal - discount);
    const taxAmount = Number(((taxableBase * taxRate) / 100).toFixed(2));
    const computedTotal = Number((taxableBase + taxAmount + deliveryCost).toFixed(2));
    return { subtotal, discount, taxRate, deliveryCost, taxableBase, taxAmount, computedTotal };
  }, [bidForm.subtotal, bidForm.discountAmount, bidForm.taxRate, bidForm.deliveryCost]);

  const handleOpenBidModal = (auc) => {
    setErrorMsg('');
    setBidForm(createInitialBidForm());
    setDocuments([]);
    setDocDraftType(DOCUMENT_TYPES[0]);
    setDocDraftDesc('');
    setSelectedAuction(auc);
  };

  const handleAddFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;

    const tooLarge = picked.find((f) => f.size > 20 * 1024 * 1024);
    if (tooLarge) {
      setErrorMsg(`File "${tooLarge.name}" exceeds the 20 MB maximum size limit.`);
      e.target.value = '';
      return;
    }

    const added = picked.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      title: docDraftType || file.name,
      description: docDraftDesc.trim()
    }));

    setDocuments((prev) => [...prev, ...added]);
    setDocDraftDesc('');
    setErrorMsg('');
    e.target.value = '';
  };

  const handleRemoveDocument = (id) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const handleDocumentTitleChange = (id, title) => {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, title } : d)));
  };

  const handleSubmitBid = async (e) => {
    e.preventDefault();
    if (!selectedAuction) return;

    const finalTotal =
      Number(bidForm.totalAmount || 0) > 0
        ? Number(bidForm.totalAmount)
        : pricing.computedTotal;

    if (finalTotal <= 0) {
      setErrorMsg('Please enter either a Subtotal or a Total Bid Amount greater than 0.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');

      const fd = new FormData();
      Object.entries({
        ...bidForm,
        taxAmount: pricing.taxAmount,
        totalAmount: finalTotal,
        vatRegistered: String(Boolean(bidForm.vatRegistered))
      }).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          fd.append(key, String(val));
        }
      });

      fd.append(
        'documentTitles',
        JSON.stringify(documents.map((d) => d.title || d.file.name))
      );
      fd.append(
        'documentDescriptions',
        JSON.stringify(documents.map((d) => d.description || ''))
      );
      documents.forEach((d) => {
        fd.append('documents', d.file);
      });

      const res = await api.post(`/procurement/public/auctions/${selectedAuction._id}/bids`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const bidNumber = res.data?.data?.bidNumber;
      const docCount = res.data?.data?.documentCount ?? documents.length;
      setSuccessMsg(
        `Bid submitted for "${selectedAuction.auctionTitle}"${bidNumber ? ` — Ref: ${bidNumber}` : ''}${
          docCount > 0 ? ` (${docCount} supporting document${docCount === 1 ? '' : 's'} attached)` : ''
        }.`
      );
      setSelectedAuction(null);
      setBidForm(createInitialBidForm());
      setDocuments([]);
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
        {errorMsg && !selectedAuction && (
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
                  onClick={() => handleOpenBidModal(auc)}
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

      {/* Detailed Submit Bid Modal */}
      {selectedAuction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
            {/* Sticky Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0 bg-white dark:bg-[#0e1626]">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-[#00ced1] bg-[#00ced1]/10 px-2.5 py-0.5 rounded-full">
                    {selectedAuction.auctionCode}
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                    Tender Bid Submission
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {selectedAuction.auctionTitle}
                  {selectedAuction.endDate
                    ? ` • Closing: ${new Date(selectedAuction.endDate).toLocaleDateString()}`
                    : ''}
                  {selectedAuction.estimatedBudget
                    ? ` • Reserve: ETB ${Number(selectedAuction.estimatedBudget).toLocaleString()}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAuction(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form id="public-bid-form" onSubmit={handleSubmitBid} className="overflow-y-auto flex-1 p-6 space-y-6 text-sm">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 flex items-center gap-2 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Section 1: Bidder / Company Information */}
              <section className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-[#070b14]/60 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                  <Building2 className="w-4 h-4 text-[#00ced1]" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    1. Bidder / Company Information
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Company / Supplier Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={bidForm.supplierName}
                      onChange={(e) => setBidForm({ ...bidForm, supplierName: e.target.value })}
                      placeholder="e.g. Ethio Print & Media Supplies PLC"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Contact Person *
                    </label>
                    <input
                      type="text"
                      required
                      value={bidForm.contactPerson}
                      onChange={(e) => setBidForm({ ...bidForm, contactPerson: e.target.value })}
                      placeholder="Authorized representative full name"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Business Type
                    </label>
                    <select
                      value={bidForm.businessType}
                      onChange={(e) => setBidForm({ ...bidForm, businessType: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    >
                      <option value="">Select business type...</option>
                      {BUSINESS_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={bidForm.supplierEmail}
                      onChange={(e) => setBidForm({ ...bidForm, supplierEmail: e.target.value })}
                      placeholder="vendor@company.com"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={bidForm.supplierPhone}
                      onChange={(e) => setBidForm({ ...bidForm, supplierPhone: e.target.value })}
                      placeholder="+251 9..."
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Company Address / Location
                    </label>
                    <input
                      type="text"
                      value={bidForm.companyAddress}
                      onChange={(e) => setBidForm({ ...bidForm, companyAddress: e.target.value })}
                      placeholder="e.g. Bole Subcity, Woreda 03, Addis Ababa"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      TIN Number
                    </label>
                    <input
                      type="text"
                      value={bidForm.tinNumber}
                      onChange={(e) => setBidForm({ ...bidForm, tinNumber: e.target.value })}
                      placeholder="e.g. 0012345678"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Business / Trade License #
                    </label>
                    <input
                      type="text"
                      value={bidForm.businessLicenseNumber}
                      onChange={(e) => setBidForm({ ...bidForm, businessLicenseNumber: e.target.value })}
                      placeholder="e.g. BL/AA/2025/00412"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bidForm.vatRegistered}
                        onChange={(e) =>
                          setBidForm({
                            ...bidForm,
                            vatRegistered: e.target.checked,
                            taxRate: e.target.checked ? 15 : 0
                          })
                        }
                        className="w-4 h-4 rounded accent-[#00ced1]"
                      />
                      <span>VAT Registered Supplier</span>
                    </label>

                    {bidForm.vatRegistered && (
                      <input
                        type="text"
                        value={bidForm.vatNumber}
                        onChange={(e) => setBidForm({ ...bidForm, vatNumber: e.target.value })}
                        placeholder="VAT Registration Number"
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-[#00ced1]"
                      />
                    )}
                  </div>
                </div>
              </section>

              {/* Section 2: Financial Offer & Pricing Breakdown */}
              <section className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-[#070b14]/60 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                  <DollarSign className="w-4 h-4 text-[#00ced1]" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    2. Financial Offer &amp; Pricing Breakdown
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Currency
                    </label>
                    <select
                      value={bidForm.currency}
                      onChange={(e) => setBidForm({ ...bidForm, currency: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    >
                      <option value="ETB">ETB</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Subtotal (Before Tax)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={bidForm.subtotal}
                      onChange={(e) => setBidForm({ ...bidForm, subtotal: e.target.value })}
                      placeholder="0.00"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Discount Amount
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={bidForm.discountAmount}
                      onChange={(e) => setBidForm({ ...bidForm, discountAmount: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      VAT / Tax Rate (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={bidForm.taxRate}
                      onChange={(e) => setBidForm({ ...bidForm, taxRate: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Tax Amount (Auto)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={pricing.taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0b1220] border border-slate-200 dark:border-slate-700/80 text-slate-500 font-mono cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Delivery / Freight Cost
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={bidForm.deliveryCost}
                      onChange={(e) => setBidForm({ ...bidForm, deliveryCost: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Total Bid Amount ({bidForm.currency}) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={bidForm.totalAmount}
                      onChange={(e) => setBidForm({ ...bidForm, totalAmount: e.target.value })}
                      placeholder={
                        pricing.computedTotal > 0
                          ? `${pricing.computedTotal.toFixed(2)} (Auto)`
                          : 'Enter total amount'
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border-2 border-[#00ced1]/50 font-mono font-bold text-[#00ced1] focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Bid Bond / CPO Amount
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={bidForm.bidBondAmount}
                      onChange={(e) => setBidForm({ ...bidForm, bidBondAmount: e.target.value })}
                      placeholder="0.00"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Bid Validity (Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={bidForm.bidValidityDays}
                      onChange={(e) => setBidForm({ ...bidForm, bidValidityDays: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#00ced1]/10 border border-[#00ced1]/30 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Calculated Grand Total (incl. VAT &amp; Delivery)
                  </span>
                  <span className="font-mono font-black text-sm text-[#00ced1]">
                    {bidForm.currency}{' '}
                    {(Number(bidForm.totalAmount || 0) > 0
                      ? Number(bidForm.totalAmount)
                      : pricing.computedTotal
                    ).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </section>

              {/* Section 3: Delivery, Payment & Technical Compliance */}
              <section className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-[#070b14]/60 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                  <Truck className="w-4 h-4 text-[#00ced1]" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    3. Delivery, Payment &amp; Technical Compliance
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Delivery Lead Time (Days) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={bidForm.deliveryTime}
                      onChange={(e) => setBidForm({ ...bidForm, deliveryTime: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Payment Terms
                    </label>
                    <select
                      value={bidForm.paymentTerms}
                      onChange={(e) => setBidForm({ ...bidForm, paymentTerms: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    >
                      {PAYMENT_TERMS_OPTIONS.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Delivery Location / Terms
                    </label>
                    <input
                      type="text"
                      value={bidForm.deliveryLocation}
                      onChange={(e) => setBidForm({ ...bidForm, deliveryLocation: e.target.value })}
                      placeholder="e.g. DDP Addis Ababa Warehouse"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Warranty / Guarantee Terms
                    </label>
                    <input
                      type="text"
                      value={bidForm.warrantyTerms}
                      onChange={(e) => setBidForm({ ...bidForm, warrantyTerms: e.target.value })}
                      placeholder="e.g. 12 months manufacturer warranty"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Technical Specifications &amp; Compliance Statement
                    </label>
                    <textarea
                      rows={2}
                      value={bidForm.technicalSpecs}
                      onChange={(e) => setBidForm({ ...bidForm, technicalSpecs: e.target.value })}
                      placeholder="Brand, origin, GSM/thickness, quality standards, certifications, sample availability..."
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 resize-none focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Additional Notes / Remarks
                    </label>
                    <textarea
                      rows={2}
                      value={bidForm.notes}
                      onChange={(e) => setBidForm({ ...bidForm, notes: e.target.value })}
                      placeholder="Optional clarifications, after-sales support, packaging, or delivery conditions..."
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 resize-none focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>
                </div>
              </section>

              {/* Section 4: Supporting Documents (Stored in Evidence Table) */}
              <section className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-[#070b14]/60 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#00ced1]" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      4. Tender Supporting Documents (Evidence Vault)
                    </h4>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-[#00ced1] bg-[#00ced1]/10 px-2 py-0.5 rounded-full">
                    {documents.length} file{documents.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Document Type
                    </label>
                    <select
                      value={docDraftType}
                      onChange={(e) => setDocDraftType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-[#00ced1]"
                    >
                      {DOCUMENT_TYPES.map((dt) => (
                        <option key={dt} value={dt}>
                          {dt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Description (Optional)
                    </label>
                    <input
                      type="text"
                      value={docDraftDesc}
                      onChange={(e) => setDocDraftDesc(e.target.value)}
                      placeholder="e.g. Renewed for 2018 E.C."
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>

                  <div className="flex items-end">
                    <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#00ced1]/15 border border-[#00ced1]/40 text-[#00ced1] hover:bg-[#00ced1]/25 text-xs font-bold cursor-pointer transition-colors">
                      <Upload className="w-4 h-4" />
                      <span>Attach File(s)</span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar"
                        onChange={handleAddFiles}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Accepted: PDF, JPG, PNG, DOC/DOCX, XLS/XLSX, ZIP/RAR (max 20 MB per file). All documents are securely saved to the Evidence Table for procurement &amp; management review.
                </p>

                {documents.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                    <Paperclip className="w-4 h-4 mx-auto mb-1 text-slate-400" />
                    No supporting documents attached yet (Trade License, TIN, VAT, Technical/Financial Proposal, CPO).
                  </div>
                ) : (
                  <div className="space-y-2">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="p-2 rounded-lg bg-[#00ced1]/10 text-[#00ced1] shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <select
                              value={doc.title}
                              onChange={(e) => handleDocumentTitleChange(doc.id, e.target.value)}
                              className="text-xs font-bold text-slate-800 dark:text-slate-100 bg-transparent focus:outline-none max-w-full"
                            >
                              {DOCUMENT_TYPES.map((dt) => (
                                <option key={dt} value={dt} className="bg-white dark:bg-[#0e1626]">
                                  {dt}
                                </option>
                              ))}
                            </select>
                            <div className="text-[11px] text-slate-500 truncate">
                              {doc.file.name} • {formatFileSize(doc.file.size)}
                              {doc.description ? ` — ${doc.description}` : ''}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDocument(doc.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer self-end sm:self-center shrink-0"
                          title="Remove document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </form>

            {/* Sticky Footer */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#0e1626]">
              <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                Fields marked <span className="text-rose-500 font-bold">*</span> are required
              </div>
              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={() => setSelectedAuction(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="public-bid-form"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Submitting Bid...' : 'Submit Official Bid'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
