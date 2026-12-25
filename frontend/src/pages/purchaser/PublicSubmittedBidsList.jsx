import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  RefreshCw,
  ExternalLink,
  Eye,
  Paperclip,
  CheckCircle2,
  XCircle,
  Star,
  AlertCircle,
  Globe,
  Building2,
  DollarSign,
  Truck,
  ShieldCheck,
  X
} from 'lucide-react';
import procurementService from '../../services/procurementService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import SearchInput from '../../components/common/SearchInput';
import SearchableSelect from '../../components/common/SearchableSelect';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

const STATUS_BADGES = {
  submitted: 'bg-sky-500/15 text-sky-500 border-sky-500/30',
  shortlisted: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  accepted: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
  rejected: 'bg-rose-500/15 text-rose-500 border-rose-500/30'
};

export default function PublicSubmittedBidsList({ embedded = false } = {}) {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canReviewBids = hasAnyRole(user, [ROLES.PURCHASING, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);

  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sourceFilter, setSourceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tenderFilter, setTenderFilter] = useState('');
  const [selectedBid, setSelectedBid] = useState(null);
  const [updatingKey, setUpdatingKey] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'PurchaserAuctionBid',
    entityId: '',
    entityTitle: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await procurementService.getPurchaserAuctions();
      setAuctions(res.data || []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to load submitted bids');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const allBids = useMemo(() => {
    const rows = [];
    auctions.forEach((auc) => {
      (auc.bids || []).forEach((bid) => {
        rows.push({
          ...bid,
          auctionId: auc._id,
          auctionCode: auc.auctionCode,
          auctionTitle: auc.auctionTitle || auc.title || 'Tender',
          auctionBudget: auc.estimatedBudget ?? auc.reservePrice ?? 0,
          auctionClosingDate: auc.endDate || auc.closingDate,
          supplierDisplay: bid.supplierId?.name || bid.supplierName || 'Vendor',
          source: bid.submittedFrom || (bid.supplierId ? 'internal' : 'public')
        });
      });
    });
    return rows.sort((a, b) => new Date(b.submissionDate || b.createdAt || 0) - new Date(a.submissionDate || a.createdAt || 0));
  }, [auctions]);

  const filteredBids = useMemo(() => {
    return allBids.filter((b) => {
      if (sourceFilter !== 'all' && b.source !== sourceFilter) return false;
      if (statusFilter !== 'all' && (b.status || 'submitted') !== statusFilter) return false;
      if (tenderFilter && String(b.auctionId) !== String(tenderFilter)) return false;
      return true;
    });
  }, [allBids, sourceFilter, statusFilter, tenderFilter]);

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems,
    totalItems
  } = useSearchPagination(filteredBids, {
    searchExtractor: (b) =>
      [
        b.bidNumber,
        b.auctionCode,
        b.auctionTitle,
        b.supplierDisplay,
        b.contactPerson,
        b.supplierEmail,
        b.supplierPhone,
        b.tinNumber,
        b.businessLicenseNumber,
        b.businessType,
        b.paymentTerms,
        b.status,
        b.source
      ].join(' ')
  });

  const stats = useMemo(() => {
    const total = allBids.length;
    const publicCount = allBids.filter((b) => b.source === 'public').length;
    const withDocs = allBids.filter((b) => (b.documentCount || 0) > 0).length;
    const shortlistedOrAccepted = allBids.filter((b) => ['shortlisted', 'accepted'].includes(b.status)).length;
    return { total, publicCount, withDocs, shortlistedOrAccepted };
  }, [allBids]);

  const openEvidence = (bid) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'PurchaserAuctionBid',
      entityId: bid._id,
      entityTitle: `${bid.bidNumber || 'Bid'} — ${bid.supplierDisplay}`
    });
  };

  const handleStatusUpdate = async (bid, newStatus) => {
    try {
      setUpdatingKey(`${bid._id}-${newStatus}`);
      setErrorMsg('');
      await procurementService.updateBidStatus(bid.auctionId, bid._id, newStatus);
      setSuccessMsg(`Bid ${bid.bidNumber || bid.supplierDisplay} marked as "${newStatus}".`);
      setAuctions((prev) =>
        prev.map((a) =>
          String(a._id) === String(bid.auctionId)
            ? {
                ...a,
                bids: (a.bids || []).map((item) =>
                  String(item._id) === String(bid._id) ? { ...item, status: newStatus } : item
                )
              }
            : a
        )
      );
      if (selectedBid && String(selectedBid._id) === String(bid._id)) {
        setSelectedBid((prev) => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update bid status');
    } finally {
      setUpdatingKey('');
    }
  };

  const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : '—');
  const formatFileSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className={embedded ? 'space-y-6' : 'p-4 sm:p-6 lg:p-8 space-y-6'}>
      {/* Header */}
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-7 h-7 text-[#00ced1]" />
              <span>
                {isAmharic
                  ? 'ከሕዝብ ጨረታ የቀረቡ ማመልከቻዎች (Submitted Bids)'
                  : 'Submitted Tender Bids (Public & Internal)'}
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isAmharic
                ? 'ከሕዝብ የጨረታ ገጽ የቀረቡ ሙሉ የአቅራቢ መረጃዎችንና ሰነዶችን (Evidence) ይመልከቱ።'
                : 'Review full vendor details, financial breakdowns, and Evidence Vault documents submitted from the Public Tenders portal.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="/tenders"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-500/40 text-amber-500 hover:bg-amber-500/10 font-bold text-xs transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isAmharic ? 'የሕዝብ ጨረታ ገጽ' : 'Open Public Tender Page'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* Notifications */}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Total Submitted Bids</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.total}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
          <div className="text-[11px] font-semibold uppercase text-slate-500">From Public Portal</div>
          <div className="text-2xl font-black text-[#00ced1] mt-1">{stats.publicCount}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
          <div className="text-[11px] font-semibold uppercase text-slate-500">With Evidence Docs</div>
          <div className="text-2xl font-black text-amber-500 mt-1">{stats.withDocs}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Shortlisted / Accepted</div>
          <div className="text-2xl font-black text-emerald-500 mt-1">{stats.shortlistedOrAccepted}</div>
        </div>
      </div>

      {/* Filters & Live Search */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={
            isAmharic
              ? 'በጨረታ መለያ፣ አቅራቢ፣ ኮድ፣ TIN፣ ስልክ ወይም ኢሜይል ይፈልጉ...'
              : 'Search by bid ref, supplier, tender code, TIN, phone, email...'
          }
          className="flex-1"
        />

        <div className="w-full lg:w-64">
          <SearchableSelect
            value={tenderFilter}
            onChange={setTenderFilter}
            placeholder={isAmharic ? 'ሁሉም ጨረታዎች' : 'All Tenders'}
            options={[
              { value: '', label: isAmharic ? 'ሁሉም ጨረታዎች' : 'All Tenders' },
              ...auctions.map((a) => ({
                value: a._id,
                label: `${a.auctionCode} — ${a.auctionTitle || a.title || ''}`,
                searchText: `${a.auctionCode} ${a.auctionTitle || a.title || ''}`
              }))
            ]}
          />
        </div>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <option value="all">{isAmharic ? 'ሁሉም ምንጮች' : 'All Sources'}</option>
          <option value="public">{isAmharic ? 'የሕዝብ ገጽ ብቻ' : 'Public Portal'}</option>
          <option value="internal">{isAmharic ? 'ውስጣዊ ብቻ' : 'Internal'}</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
          <option value="submitted">Submitted</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#121c2e] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3 px-4 font-bold">Bid Ref &amp; Source</th>
                <th className="py-3 px-4 font-bold">Tender</th>
                <th className="py-3 px-4 font-bold">Bidder / Company</th>
                <th className="py-3 px-4 font-bold">TIN / License</th>
                {canViewFinancials && <th className="py-3 px-4 font-bold text-right">Total Bid</th>}
                <th className="py-3 px-4 font-bold">Delivery &amp; Terms</th>
                <th className="py-3 px-4 font-bold text-center">Docs</th>
                <th className="py-3 px-4 font-bold text-center">Status</th>
                <th className="py-3 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan={canViewFinancials ? 9 : 8} className="py-12 text-center text-slate-500">
                    Loading submitted bids...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={canViewFinancials ? 9 : 8} className="py-12 text-center text-slate-500">
                    No submitted bids found matching your filters.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((bid) => (
                  <tr key={bid._id} className="hover:bg-slate-50/70 dark:hover:bg-[#121c2e]/50 transition-colors">
                    <td className="py-3 px-4 align-top">
                      <div className="font-mono font-bold text-[#00ced1]">{bid.bidNumber || '—'}</div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            bid.source === 'public'
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-slate-500/15 text-slate-400'
                          }`}
                        >
                          {bid.source}
                        </span>
                        <span className="text-[10px] text-slate-400">{formatDate(bid.submissionDate || bid.createdAt)}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top max-w-[180px]">
                      <div className="font-mono font-bold text-slate-700 dark:text-slate-200">{bid.auctionCode}</div>
                      <div className="text-[11px] text-slate-500 truncate" title={bid.auctionTitle}>
                        {bid.auctionTitle}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top">
                      <div className="font-bold text-slate-900 dark:text-white">{bid.supplierDisplay}</div>
                      {bid.contactPerson && (
                        <div className="text-[11px] text-slate-500">Attn: {bid.contactPerson}</div>
                      )}
                      {(bid.supplierPhone || bid.supplierEmail) && (
                        <div className="text-[10px] text-slate-400">
                          {[bid.supplierPhone, bid.supplierEmail].filter(Boolean).join(' • ')}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 align-top font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      <div>{bid.tinNumber ? `TIN: ${bid.tinNumber}` : '—'}</div>
                      {bid.businessLicenseNumber && (
                        <div className="text-[10px] text-slate-400">Lic: {bid.businessLicenseNumber}</div>
                      )}
                      {bid.vatRegistered && (
                        <div className="text-[10px] text-emerald-500 font-semibold">
                          VAT{bid.vatNumber ? `: ${bid.vatNumber}` : ' Reg.'}
                        </div>
                      )}
                    </td>

                    {canViewFinancials && (
                      <td className="py-3 px-4 align-top text-right">
                        <div className="font-mono font-bold text-emerald-500">
                          {bid.currency || 'ETB'} {Number(bid.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {bid.taxAmount > 0 ? `incl. ${bid.taxRate ?? 15}% VAT` : 'No VAT'}
                          {bid.deliveryCost > 0 ? ` + freight` : ''}
                        </div>
                      </td>
                    )}

                    <td className="py-3 px-4 align-top max-w-[180px]">
                      <div className="font-semibold text-slate-700 dark:text-slate-200">
                        {bid.deliveryTime || '0'} days
                      </div>
                      <div className="text-[10px] text-slate-500 truncate" title={bid.paymentTerms}>
                        {bid.paymentTerms || '—'}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top text-center">
                      <button
                        type="button"
                        onClick={() => openEvidence(bid)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] font-mono text-[11px] font-bold transition-colors cursor-pointer"
                        title="Open Evidence Vault documents"
                      >
                        <Paperclip className="w-3 h-3" />
                        <span>{bid.documentCount || 0}</span>
                      </button>
                    </td>

                    <td className="py-3 px-4 align-top text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                          STATUS_BADGES[bid.status || 'submitted'] || STATUS_BADGES.submitted
                        }`}
                      >
                        {bid.status || 'submitted'}
                      </span>
                    </td>

                    <td className="py-3 px-4 align-top text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedBid(bid)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-300 cursor-pointer"
                          title="View Full Bid Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canReviewBids && bid.status !== 'shortlisted' && bid.status !== 'accepted' && (
                          <button
                            type="button"
                            disabled={Boolean(updatingKey)}
                            onClick={() => handleStatusUpdate(bid, 'shortlisted')}
                            className="p-1.5 rounded-lg border border-amber-500/30 text-amber-500 hover:bg-amber-500/10 cursor-pointer disabled:opacity-50"
                            title="Shortlist Bid"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canReviewBids && bid.status !== 'accepted' && (
                          <button
                            type="button"
                            disabled={Boolean(updatingKey)}
                            onClick={() => handleStatusUpdate(bid, 'accepted')}
                            className="p-1.5 rounded-lg border border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50"
                            title="Accept Bid"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canReviewBids && bid.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={Boolean(updatingKey)}
                            onClick={() => handleStatusUpdate(bid, 'rejected')}
                            className="p-1.5 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                            title="Reject Bid"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          totalItems={totalItems}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={setRowsPerPage}
        />
      </div>

      {/* Full Bid Details Modal */}
      {selectedBid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-[#00ced1] bg-[#00ced1]/10 px-2.5 py-0.5 rounded-full">
                    {selectedBid.bidNumber || 'Bid'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                      STATUS_BADGES[selectedBid.status || 'submitted'] || STATUS_BADGES.submitted
                    }`}
                  >
                    {selectedBid.status || 'submitted'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 text-[10px] font-bold uppercase">
                    {selectedBid.source}
                  </span>
                </div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white mt-1 truncate">
                  {selectedBid.supplierDisplay}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  Tender: {selectedBid.auctionCode} — {selectedBid.auctionTitle} • Submitted {formatDate(selectedBid.submissionDate || selectedBid.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBid(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-6 space-y-5 text-xs">
              {/* 1. Bidder Information */}
              <section className="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#070b14]/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-2 font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <Building2 className="w-4 h-4 text-[#00ced1]" />
                  <span>Bidder / Company Details</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><span className="text-slate-400 block">Company Name</span><span className="font-bold">{selectedBid.supplierDisplay}</span></div>
                  <div><span className="text-slate-400 block">Contact Person</span><span className="font-semibold">{selectedBid.contactPerson || '—'}</span></div>
                  <div><span className="text-slate-400 block">Business Type</span><span>{selectedBid.businessType || '—'}</span></div>
                  <div><span className="text-slate-400 block">Phone</span><span className="font-mono">{selectedBid.supplierPhone || '—'}</span></div>
                  <div><span className="text-slate-400 block">Email</span><span>{selectedBid.supplierEmail || '—'}</span></div>
                  <div><span className="text-slate-400 block">Address / Location</span><span>{selectedBid.companyAddress || '—'}</span></div>
                  <div><span className="text-slate-400 block">TIN Number</span><span className="font-mono">{selectedBid.tinNumber || '—'}</span></div>
                  <div><span className="text-slate-400 block">Business / Trade License #</span><span className="font-mono">{selectedBid.businessLicenseNumber || '—'}</span></div>
                  <div>
                    <span className="text-slate-400 block">VAT Registered</span>
                    <span>{selectedBid.vatRegistered ? `Yes (${selectedBid.vatNumber || 'No # provided'})` : 'No'}</span>
                  </div>
                </div>
              </section>

              {/* 2. Financial Breakdown */}
              {canViewFinancials && (
                <section className="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#070b14]/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    <DollarSign className="w-4 h-4 text-[#00ced1]" />
                    <span>Financial Offer Breakdown</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <span className="text-slate-400 block">Subtotal</span>
                      <span className="font-mono font-semibold">{selectedBid.currency || 'ETB'} {Number(selectedBid.subtotal || 0).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Discount</span>
                      <span className="font-mono">{selectedBid.currency || 'ETB'} {Number(selectedBid.discountAmount || 0).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">VAT / Tax ({selectedBid.taxRate ?? 15}%)</span>
                      <span className="font-mono">{selectedBid.currency || 'ETB'} {Number(selectedBid.taxAmount || 0).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Delivery / Freight</span>
                      <span className="font-mono">{selectedBid.currency || 'ETB'} {Number(selectedBid.deliveryCost || 0).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Bid Bond / CPO</span>
                      <span className="font-mono">{selectedBid.currency || 'ETB'} {Number(selectedBid.bidBondAmount || 0).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Bid Validity</span>
                      <span className="font-mono">{selectedBid.bidValidityDays || 30} days</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                    <span className="font-bold text-slate-700 dark:text-slate-200">Total Bid Amount</span>
                    <span className="font-mono font-black text-base text-emerald-500">
                      {selectedBid.currency || 'ETB'} {Number(selectedBid.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </section>
              )}

              {/* 3. Delivery & Technical Compliance */}
              <section className="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#070b14]/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-2 font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <Truck className="w-4 h-4 text-[#00ced1]" />
                  <span>Delivery, Payment &amp; Technical Compliance</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><span className="text-slate-400 block">Delivery Lead Time</span><span className="font-semibold">{selectedBid.deliveryTime || '0'} days</span></div>
                  <div><span className="text-slate-400 block">Payment Terms</span><span>{selectedBid.paymentTerms || '—'}</span></div>
                  <div><span className="text-slate-400 block">Delivery Location</span><span>{selectedBid.deliveryLocation || '—'}</span></div>
                  <div><span className="text-slate-400 block">Warranty / Guarantee</span><span>{selectedBid.warrantyTerms || '—'}</span></div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-400 block">Technical Specifications &amp; Compliance</span>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{selectedBid.technicalSpecs || '—'}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-400 block">Additional Notes</span>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{selectedBid.notes || '—'}</p>
                  </div>
                </div>
              </section>

              {/* 4. Attached Evidence Documents */}
              <section className="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#070b14]/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    <ShieldCheck className="w-4 h-4 text-[#00ced1]" />
                    <span>Supporting Documents (Evidence Table)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEvidence(selectedBid)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] hover:bg-[#00ced1]/25 font-bold cursor-pointer"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Manage / Verify in Evidence Drawer</span>
                  </button>
                </div>

                {(!selectedBid.documents || selectedBid.documents.length === 0) ? (
                  <p className="text-slate-500">No supporting documents attached to this bid.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedBid.documents.map((doc, idx) => (
                      <div
                        key={doc._id || idx}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 dark:text-slate-100 truncate">{doc.title || doc.fileName}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {doc.fileName}
                            {doc.fileSize ? ` • ${formatFileSize(doc.fileSize)}` : ''}
                            {doc.description ? ` — ${doc.description}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase text-slate-500">
                            {doc.status || 'pending'}
                          </span>
                          {doc.fileUrl && (
                            <a
                              href={doc.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20 font-bold"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Open</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              {canReviewBids ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(updatingKey) || selectedBid.status === 'shortlisted'}
                    onClick={() => handleStatusUpdate(selectedBid, 'shortlisted')}
                    className="px-3 py-1.5 rounded-xl border border-amber-500/40 text-amber-500 hover:bg-amber-500/10 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Shortlist
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(updatingKey) || selectedBid.status === 'accepted'}
                    onClick={() => handleStatusUpdate(selectedBid, 'accepted')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-500 hover:bg-emerald-500/25 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Accept Bid
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(updatingKey) || selectedBid.status === 'rejected'}
                    onClick={() => handleStatusUpdate(selectedBid, 'rejected')}
                    className="px-3 py-1.5 rounded-xl border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              ) : (
                <div />
              )}
              <button
                type="button"
                onClick={() => setSelectedBid(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evidence Drawer for Bid Documents */}
      <EvidenceDrawer
        isOpen={evidenceDrawer.isOpen}
        onClose={() => {
          setEvidenceDrawer((prev) => ({ ...prev, isOpen: false }));
          fetchData();
        }}
        entityType={evidenceDrawer.entityType}
        entityId={evidenceDrawer.entityId}
        entityTitle={evidenceDrawer.entityTitle}
      />
    </div>
  );
}
