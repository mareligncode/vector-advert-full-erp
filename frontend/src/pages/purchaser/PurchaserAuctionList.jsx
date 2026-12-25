import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Gavel,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Clock,
  Award,
  Eye,
  Paperclip,
  FileText
} from 'lucide-react';
import procurementService from '../../services/procurementService';
import supplierCreditService from '../../services/supplierCreditService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import PublicSubmittedBidsList from './PublicSubmittedBidsList';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

export default function PurchaserAuctionList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canManageAuctions = hasAnyRole(user, [ROLES.PURCHASING, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);

  const [auctions, setAuctions] = useState([]);
  const [activeTab, setActiveTab] = useState('tenders');
  const [viewAuction, setViewAuction] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [bidModalOpen, setBidModalOpen] = useState(false);
  const [selectedAuction, setSelectedAuction] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'PurchaserAuction',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (auc) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'PurchaserAuction',
      entityId: auc._id,
      entityTitle: `Tender ${auc.auctionCode || ''} — ${auc.auctionTitle || auc.title || 'Auction'}`
    });
  };

  const [auctionForm, setAuctionForm] = useState({
    title: '',
    description: '',
    reservePrice: 100000,
    closingDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  });

  const [bidForm, setBidForm] = useState({
    supplierId: '',
    bidAmount: 0,
    deliveryCommitmentDays: 7,
    notes: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [aucRes, supRes] = await Promise.allSettled([
        procurementService.getPurchaserAuctions(),
        supplierCreditService.getSuppliers()
      ]);

      if (aucRes.status === 'fulfilled') setAuctions(aucRes.value.data || []);
      if (supRes.status === 'fulfilled') setSuppliers(supRes.value.data || []);
    } catch (err) {
      console.error('Error fetching auctions:', err);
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
    paginatedItems: paginatedAuctions,
    totalItems: totalAuctions
  } = useSearchPagination(auctions, {
    searchExtractor: (auc) =>
      [
        auc.auctionCode,
        auc.auctionTitle,
        auc.title,
        auc.description,
        auc.status,
        ...(auc.bids || []).map((b) => b.supplierId?.name || b.supplierName || '')
      ].join(' ')
  });

  const handleCreateAuction = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      await procurementService.createPurchaserAuction(auctionForm);
      setSuccessMsg('Procurement auction published!');
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to create auction');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenBidModal = (auction) => {
    setSelectedAuction(auction);
    setBidForm({
      supplierId: suppliers[0]?._id || '',
      bidAmount: auction.reservePrice || 10000,
      deliveryCommitmentDays: 5,
      notes: ''
    });
    setBidModalOpen(true);
  };

  const handleSubmitBid = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      await procurementService.submitBid(selectedAuction._id, bidForm);
      setSuccessMsg('Vendor bid submitted successfully!');
      setBidModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit bid');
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
            <Gavel className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'ጨረታዎችና የጨረታ ግዥ (Auctions & Bidding)' : 'Procurement Tenders & Reverse Auctions'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Conduct competitive supplier bidding and reverse tenders for high-value media, machinery, or raw materials.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab((t) => (t === 'submitted' ? 'tenders' : 'submitted'))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-semibold text-xs transition-colors shadow-sm cursor-pointer ${
              activeTab === 'submitted'
                ? 'border-[#00ced1] bg-[#00ced1]/15 text-[#00ced1]'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-700 dark:text-slate-200 hover:border-[#00ced1] hover:text-[#00ced1]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isAmharic ? 'የቀረቡ ጨረታዎች' : 'Submitted Bids'}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-[#00ced1]/15 text-[#00ced1] font-mono text-[10px] font-bold">
              {auctions.reduce((sum, a) => sum + (a.bids?.length || 0), 0)}
            </span>
          </button>
          <a
            href="/tenders"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-700 dark:text-slate-200 hover:border-[#00ced1] hover:text-[#00ced1] font-semibold text-xs transition-colors shadow-sm"
          >
            {isAmharic ? 'የህዝብ ጨረታ ገጽ' : 'Public Tenders Page'}
          </a>
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          {canManageAuctions && (
            <button
              type="button"
              onClick={() => {
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{isAmharic ? 'አዲስ ጨረታ አውጣ' : 'Publish New Tender'}</span>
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

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('tenders')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'tenders'
              ? 'bg-[#00ced1]/15 text-[#00ced1] border border-[#00ced1]/30'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <Gavel className="w-3.5 h-3.5" />
          <span>{isAmharic ? 'ጨረታዎችና ጨረታ ግዥ' : 'Tenders & Auctions'}</span>
          <span className="font-mono text-[10px] opacity-80">({auctions.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('submitted')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'submitted'
              ? 'bg-[#00ced1]/15 text-[#00ced1] border border-[#00ced1]/30'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{isAmharic ? 'ከሕዝብ ገጽ የቀረቡ ጨረታዎች' : 'Submitted Bids (Public & Internal)'}</span>
          <span className="font-mono text-[10px] opacity-80">
            ({auctions.reduce((sum, a) => sum + (a.bids?.length || 0), 0)})
          </span>
        </button>
      </div>

      {activeTab === 'submitted' ? (
        <PublicSubmittedBidsList embedded />
      ) : (
        <>
          {/* Search Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex items-center gap-3">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder={isAmharic ? 'በርዕስ፣ መግለጫ ወይም አቅራቢ ፈልግ...' : 'Search by tender title, code, description, or bidder...'}
            />
          </div>

      {/* Auctions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {loading ? (
          <div className="col-span-2 py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'ጨረታዎች በመጫን ላይ...' : 'Loading tenders and auctions...'}
          </div>
        ) : totalAuctions === 0 ? (
          <div className="col-span-2 py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም ንቁ የግዥ ጨረታ የለም። አቅራቢዎችን ለመጋበዝ "አዲስ ጨረታ አውጣ" የሚለውን ይጫኑ።'
              : 'No active procurement tenders. Click "Publish New Tender" to invite supplier bids.'}
          </div>
        ) : (
          paginatedAuctions.map((auc) => (
            <div
              key={auc._id}
              className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{auc.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{auc.description}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold uppercase">
                  {auc.status || 'Active'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Reserve Budget:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    ETB {Number(auc.estimatedBudget ?? auc.reservePrice ?? 0).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Bids Received:</span>
                  <span className="font-mono font-bold text-[#00ced1]">{auc.bids?.length || 0} bids</span>
                </div>
              </div>

              {/* Bids List */}
              {auc.bids?.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <span className="text-slate-400 text-[11px] font-semibold block">Logged Supplier Bids:</span>
                  {auc.bids.map((b, idx) => (
                    <div
                      key={b._id || idx}
                      className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-[#121c2e]/70 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {b.bidNumber && (
                            <span className="font-mono text-[10px] font-bold text-[#00ced1] bg-[#00ced1]/10 px-1.5 py-0.5 rounded">
                              {b.bidNumber}
                            </span>
                          )}
                          <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                            {b.supplierId?.name || b.supplierName || 'Vendor'}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            ({b.deliveryTime ?? b.deliveryCommitmentDays ?? b.deliveryDays ?? 0} days)
                          </span>
                        </div>
                        {(b.contactPerson || b.tinNumber || b.paymentTerms) && (
                          <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                            {[
                              b.contactPerson ? `Attn: ${b.contactPerson}` : null,
                              b.tinNumber ? `TIN: ${b.tinNumber}` : null,
                              b.paymentTerms || null
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold text-emerald-400">
                          {b.currency || 'ETB'} {Number(b.totalAmount ?? b.bidAmount ?? 0).toLocaleString()}
                        </span>
                        {b._id && (
                          <button
                            type="button"
                            onClick={() =>
                              setEvidenceDrawer({
                                isOpen: true,
                                entityType: 'PurchaserAuctionBid',
                                entityId: b._id,
                                entityTitle: `${b.bidNumber || 'Bid'} — ${b.supplierId?.name || b.supplierName || 'Vendor'}`
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-[10px] font-bold text-slate-500 dark:text-slate-300 transition-colors cursor-pointer"
                            title={isAmharic ? 'የጨረታ ሰነዶች' : 'View Bid Documents (Evidence)'}
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>{b.documentCount || 0}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Closes: {new Date(auc.closingDate || Date.now()).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewAuction(auc)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                    title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEvidence(auc)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                    title={isAmharic ? 'አባሪዎችና ማስታወሻዎች' : 'Attachments & Evidence'}
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                  </button>
                  {canManageAuctions && (
                    <button
                      type="button"
                      onClick={() => handleOpenBidModal(auc)}
                      className="px-3 py-1.5 rounded-lg bg-[#00ced1]/15 text-[#00ced1] hover:bg-[#00ced1]/25 font-bold text-xs transition-colors cursor-pointer"
                    >
                      Submit Vendor Bid
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {!loading && (
        <TablePagination
          totalItems={totalAuctions}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={setRowsPerPage}
        />
      )}
        </>
      )}

      {/* Modal: New Auction */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Publish Procurement Tender</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAuction} className="space-y-4">
              <div>
                <label className="block font-semibold mb-1">Tender Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Annual Bulk Acrylic & Aluminum Supply Tender"
                  value={auctionForm.title}
                  onChange={(e) => setAuctionForm({ ...auctionForm, title: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Specifications</label>
                <textarea
                  rows={2}
                  placeholder="Detailed material specs, quality standards, delivery location..."
                  value={auctionForm.description}
                  onChange={(e) => setAuctionForm({ ...auctionForm, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 resize-none text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Reserve Budget (ETB)</label>
                  <input
                    type="number"
                    step="any"
                    value={auctionForm.reservePrice}
                    onChange={(e) => setAuctionForm({ ...auctionForm, reservePrice: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Closing Date</label>
                  <input
                    type="date"
                    value={auctionForm.closingDate}
                    onChange={(e) => setAuctionForm({ ...auctionForm, closingDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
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
                  {saving ? 'Publishing...' : 'Publish Tender'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Submit Bid */}
      {bidModalOpen && selectedAuction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Submit Bid for {selectedAuction.title}
              </h3>
              <button
                type="button"
                onClick={() => setBidModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBid} className="space-y-4">
              <div>
                <label className="block font-semibold mb-1">Bidding Supplier *</label>
                <select
                  required
                  value={bidForm.supplierId}
                  onChange={(e) => setBidForm({ ...bidForm, supplierId: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Bid Price (ETB) *</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={bidForm.bidAmount}
                    onChange={(e) => setBidForm({ ...bidForm, bidAmount: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Delivery Days</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={bidForm.deliveryCommitmentDays}
                    onChange={(e) => setBidForm({ ...bidForm, deliveryCommitmentDays: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setBidModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Recording...' : 'Submit Vendor Bid'}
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
        isOpen={Boolean(viewAuction)}
        onClose={() => setViewAuction(null)}
        icon={Gavel}
        title={viewAuction?.title || 'Tender / Auction'}
        subtitle={
          viewAuction
            ? `Closes: ${new Date(viewAuction.closingDate || Date.now()).toLocaleDateString()} • ${viewAuction.bids?.length || 0} bids`
            : ''
        }
        badge={
          viewAuction
            ? {
                label: viewAuction.status || 'Active',
                className: 'bg-emerald-500/15 text-emerald-400'
              }
            : null
        }
        sections={
          viewAuction
            ? [
                {
                  title: isAmharic ? 'የጨረታ መረጃ' : 'Tender Details',
                  fields: [
                    { label: isAmharic ? 'ርዕስ' : 'Title', value: viewAuction.title, bold: true, span: 2 },
                    { label: isAmharic ? 'መግለጫ' : 'Description / Specs', value: viewAuction.description || '—', span: 2 },
                    {
                      label: isAmharic ? 'የተያዘ በጀት' : 'Reserve Budget',
                      value: `ETB ${Number(viewAuction.reservePrice || 0).toLocaleString()}`,
                      mono: true,
                      bold: true,
                      hidden: !canViewFinancials
                    },
                    { label: isAmharic ? 'የመዝጊያ ቀን' : 'Closing Date', value: new Date(viewAuction.closingDate || Date.now()).toLocaleDateString(), mono: true }
                  ]
                },
                {
                  title: isAmharic ? 'የቀረቡ ጨረታዎች' : 'Logged Supplier Bids',
                  type: 'table',
                  columns: [
                    { key: 'bidRef', label: isAmharic ? 'መለያ' : 'Bid Ref', mono: true },
                    { key: 'supplier', label: isAmharic ? 'አቅራቢና ግንኙነት' : 'Supplier & Contact' },
                    { key: 'compliance', label: isAmharic ? 'TIN / ፈቃድ' : 'TIN / License', mono: true },
                    { key: 'terms', label: isAmharic ? 'ክፍያ / ዋስትና' : 'Payment / Terms' },
                    { key: 'delivery', label: isAmharic ? 'ማቅረቢያ' : 'Delivery' },
                    ...(canViewFinancials ? [{ key: 'amount', label: isAmharic ? 'የጨረታ ዋጋ' : 'Total Bid', align: 'right', mono: true, bold: true }] : []),
                    { key: 'docs', label: isAmharic ? 'ሰነዶች' : 'Docs', align: 'center', mono: true }
                  ],
                  rows: (viewAuction.bids || []).map((b) => ({
                    bidRef: b.bidNumber || '—',
                    supplier: [
                      b.supplierId?.name || b.supplierName || 'Vendor',
                      b.contactPerson ? `(${b.contactPerson})` : '',
                      b.supplierPhone || b.supplierEmail || ''
                    ]
                      .filter(Boolean)
                      .join(' • '),
                    compliance: [b.tinNumber ? `TIN: ${b.tinNumber}` : '', b.businessLicenseNumber ? `Lic: ${b.businessLicenseNumber}` : '']
                      .filter(Boolean)
                      .join(' / ') || '—',
                    terms: [b.paymentTerms, b.warrantyTerms ? `Warranty: ${b.warrantyTerms}` : '', b.notes]
                      .filter(Boolean)
                      .join(' • ') || '—',
                    delivery: `${b.deliveryTime ?? b.deliveryCommitmentDays ?? b.deliveryDays ?? 0} days`,
                    amount: `${b.currency || 'ETB'} ${Number(b.totalAmount ?? b.bidAmount ?? 0).toLocaleString()}`,
                    docs: `${b.documentCount || 0} file(s)`
                  }))
                }
              ]
            : []
        }
      />
    </div>
  );
}
