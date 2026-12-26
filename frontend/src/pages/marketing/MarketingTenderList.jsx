import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Paperclip, MessageSquare, ShieldCheck, Trash2, Edit2, Eye, X } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import {
  StatusBadge,
  ApprovalActionModal,
  ApprovalHistoryList,
  DetailModal,
  formatDate,
  formatBirr
} from './components/MarketingBadges';
import MarketingCommentsDrawer from './components/MarketingCommentsDrawer';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const TENDER_STATUS_OPTIONS = [
  'draft',
  'requested',
  'pending',
  'started',
  'approved',
  'submitted',
  'won',
  'lost',
  'cancelled'
];

const toDateTimeLocal = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatDateTime = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const EMPTY_FORM = {
  tenderReferenceNumber: '',
  entryDate: '',
  title: '',
  productsDescription: '',
  organizationName: '',
  organizationAddress: '',
  tenderSource: '',
  cpoAmountBirr: 0,
  publicationDate: '',
  documentPriceBirr: 0,
  submissionDeadline: '',
  estimatedValueBirr: 0,
  purchaseApproved: false,
  status: 'draft',
  remark: '',
  note: ''
};

export default function MarketingTenderList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detailTarget, setDetailTarget] = useState(null);
  const [approvalTarget, setApprovalTarget] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [commentTarget, setCommentTarget] = useState(null);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await marketingService.tenders.list({ search: search || undefined });
      if (res.success) setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      entryDate: form.entryDate || undefined,
      publicationDate: form.publicationDate || undefined,
      submissionDeadline: form.submissionDeadline || undefined,
      cpoAmountBirr: Number(form.cpoAmountBirr || 0),
      documentPriceBirr: Number(form.documentPriceBirr || 0),
      estimatedValueBirr: Number(form.estimatedValueBirr || 0),
      ...(form.note.trim() ? { note: form.note.trim() } : {})
    };
    if (editing) {
      await marketingService.tenders.update(editing._id, payload);
    } else {
      await marketingService.tenders.create(payload);
    }
    setModalOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    fetchItems();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {t('marketing.nav.tenders', 'Tenders')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.tenders.subtitle', 'Bid opportunities, deadlines, document fees, CPO requirements, approvals & Evidence')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm(EMPTY_FORM);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('marketing.tenders.newBtn', 'New Tender')}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.tenders.searchPlaceholder', 'Search tender code, title, source, or organization...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.tenders.codeCol', 'Tender Code')}</th>
                <th className="py-3 px-4">{t('marketing.tenders.titleOrgCol', 'Title & Organization')}</th>
                <th className="py-3 px-4">{t('marketing.tenders.cpoEstCol', 'CPO / Est. Value')}</th>
                <th className="py-3 px-4">{t('marketing.tenders.deadlineCol', 'Deadline')}</th>
                <th className="py-3 px-4">{t('marketing.common.approval', 'Approval')}</th>
                <th className="py-3 px-4">{t('marketing.common.status', 'Status')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {item.tenderCode}
                      <div className="text-[10px] text-slate-400">
                        {item.tenderReferenceNumber || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-400">{item.organizationName || '—'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>CPO: {formatBirr(item.cpoAmountBirr)}</div>
                      <div className="text-[10px] text-slate-400">
                        Est: {formatBirr(item.estimatedValueBirr)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDateTime(item.submissionDeadline)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.approvalStatus} />
                      {item.purchaseApproved && (
                        <span className="ml-1 text-[10px] font-bold text-emerald-600">✓ Purchase</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {isLead ? (
                        <select
                          value={item.status}
                          onChange={async (e) => {
                            await marketingService.tenders.updateStatus(item._id, e.target.value);
                            fetchItems();
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
                        >
                          {TENDER_STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s} className="capitalize">
                              {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge value={item.status} />
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.tenders.get(item._id);
                            if (res.success) setDetailTarget(res.data);
                          }}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {(isLead ||
                          ['not_requested', 'returned_for_revision'].includes(
                            item.approvalStatus || 'not_requested'
                          )) && (
                          <button
                            type="button"
                            onClick={() => setApprovalTarget(item)}
                            title="Approval"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-500 cursor-pointer"
                          >
                            <ShieldCheck className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget(item)}
                          title="Evidence"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.tenders.get(item._id);
                            if (res.success) setCommentTarget(res.data);
                          }}
                          title="Comments"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        {(isLead ||
                          (item.status === 'draft' &&
                            ['not_requested', 'returned_for_revision'].includes(
                              item.approvalStatus || 'not_requested'
                            ))) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(item);
                              setForm({
                                tenderReferenceNumber: item.tenderReferenceNumber || '',
                                entryDate: item.entryDate ? item.entryDate.slice(0, 10) : '',
                                title: item.title || '',
                                productsDescription: item.productsDescription || '',
                                organizationName: item.organizationName || '',
                                organizationAddress: item.organizationAddress || '',
                                tenderSource: item.tenderSource || '',
                                cpoAmountBirr: item.cpoAmountBirr ?? 0,
                                publicationDate: item.publicationDate ? item.publicationDate.slice(0, 10) : '',
                                documentPriceBirr: item.documentPriceBirr ?? 0,
                                submissionDeadline: toDateTimeLocal(item.submissionDeadline),
                                estimatedValueBirr: item.estimatedValueBirr ?? 0,
                                purchaseApproved: Boolean(item.purchaseApproved),
                                status: item.status || 'draft',
                                remark: item.remark || '',
                                note: ''
                              });
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        {isLead && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm('Delete tender?')) {
                                await marketingService.tenders.remove(item._id);
                                fetchItems();
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.tenderCode}` : 'New Tender'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.titleLabel', 'Tender Title *')}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter tender title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.status', 'Status')}
                  </label>
                  {isLead ? (
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="brand-input"
                    >
                      {TENDER_STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s} className="capitalize">
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="brand-input bg-slate-100/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 cursor-not-allowed capitalize font-semibold">
                      {editing ? form.status : 'draft'}
                    </div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.refNumLabel', 'Reference Number')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TND-2026-001"
                    value={form.tenderReferenceNumber}
                    onChange={(e) => setForm({ ...form, tenderReferenceNumber: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.sourceLabel', 'Tender Source')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Addis Zemen"
                    value={form.tenderSource}
                    onChange={(e) => setForm({ ...form, tenderSource: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.entryDateLabel', 'Entry Date')}
                  </label>
                  <input
                    type="date"
                    value={form.entryDate}
                    onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.orgNameLabel', 'Organization Name')}
                  </label>
                  <input
                    type="text"
                    placeholder="Issuing organization"
                    value={form.organizationName}
                    onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.orgAddressLabel', 'Organization Address')}
                  </label>
                  <input
                    type="text"
                    placeholder="Address / City"
                    value={form.organizationAddress}
                    onChange={(e) => setForm({ ...form, organizationAddress: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t('marketing.tenders.scopeLabel', 'Products / Scope Description')}
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe tender scope or products"
                  value={form.productsDescription}
                  onChange={(e) => setForm({ ...form, productsDescription: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.cpoAmountLabel', 'CPO Amount (ETB)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.cpoAmountBirr}
                    onChange={(e) => setForm({ ...form, cpoAmountBirr: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.docPriceLabel', 'Doc Price (ETB)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.documentPriceBirr}
                    onChange={(e) => setForm({ ...form, documentPriceBirr: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.estValueLabel', 'Est. Value (ETB)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.estimatedValueBirr}
                    onChange={(e) => setForm({ ...form, estimatedValueBirr: e.target.value })}
                    className="brand-input"
                  />
                </div>
                {isLead && (
                  <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 py-2">
                    <input
                      type="checkbox"
                      checked={form.purchaseApproved}
                      onChange={(e) => setForm({ ...form, purchaseApproved: e.target.checked })}
                    />
                    {t('marketing.tenders.purchaseApprovedLabel', 'Purchase Approved')}
                  </label>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.pubDateLabel', 'Publication Date')}
                  </label>
                  <input
                    type="date"
                    value={form.publicationDate}
                    onChange={(e) => setForm({ ...form, publicationDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.tenders.deadlineLabel', 'Submission Deadline (Date & Time)')}
                  </label>
                  <input
                    type="datetime-local"
                    value={form.submissionDeadline}
                    onChange={(e) => setForm({ ...form, submissionDeadline: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.remark', 'Remark')}
                  </label>
                  <input
                    type="text"
                    placeholder="Additional remark"
                    value={form.remark}
                    onChange={(e) => setForm({ ...form, remark: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.evidenceNote', 'Evidence Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    placeholder="Enter optional evidence note"
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-bold cursor-pointer"
                >
                  Save Tender
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`Tender • ${detailTarget?.tenderCode || ''}`}
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">Organization</span>
                <span className="font-bold">{detailTarget.organizationName || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Doc Price</span>
                <span className="font-bold">{formatBirr(detailTarget.documentPriceBirr)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">CPO Amount</span>
                <span className="font-bold">{formatBirr(detailTarget.cpoAmountBirr)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Deadline</span>
                <span className="font-bold">{formatDateTime(detailTarget.submissionDeadline)}</span>
              </div>
            </div>
            <div>
              <span className="text-slate-400 block">Products Description</span>
              <p>{detailTarget.productsDescription || '—'}</p>
            </div>
            <div>
              <h4 className="font-extrabold mb-1.5">Approval History</h4>
              <ApprovalHistoryList history={detailTarget.approvalHistory} />
            </div>
          </div>
        )}
      </DetailModal>

      <ApprovalActionModal
        isOpen={Boolean(approvalTarget)}
        onClose={() => setApprovalTarget(null)}
        title={`Tender Approval: ${approvalTarget?.tenderCode || ''}`}
        canDecide={isLead}
        onSubmit={async ({ action, comment }) => {
          await marketingService.tenders.approve(approvalTarget._id, { action, comment });
          fetchItems();
        }}
      />

      <EvidenceDrawer
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        entityType="Tender"
        entityId={evidenceTarget?._id}
        entityTitle={evidenceTarget?.tenderCode}
      />

      <MarketingCommentsDrawer
        isOpen={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        title={`Tender Comments • ${commentTarget?.tenderCode || ''}`}
        comments={commentTarget?.comments || []}
        onAddComment={async (message) => {
          const res = await marketingService.tenders.addComment(commentTarget._id, { message });
          if (res.success) setCommentTarget((p) => ({ ...p, comments: res.comments }));
        }}
        onEditComment={async (cid, message) => {
          await marketingService.tenders.editComment(commentTarget._id, cid, { message });
          const refreshed = await marketingService.tenders.get(commentTarget._id);
          if (refreshed.success) setCommentTarget(refreshed.data);
        }}
      />
    </div>
  );
}
