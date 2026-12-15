import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Paperclip, MessageSquare, ShieldCheck, Trash2, Edit2, Eye, X } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import {
  StatusBadge,
  ApprovalActionModal,
  DetailModal,
  formatDate,
  formatBirr,
  formatEmpName
} from './components/MarketingBadges';
import MarketingCommentsDrawer from './components/MarketingCommentsDrawer';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

function ResearchProposalPage({ mode }) {
  const { t } = useTranslation();
  const isResearch = mode === 'research';
  const service = isResearch ? marketingService.research : marketingService.proposals;
  const entityType = isResearch ? 'MarketResearch' : 'MarketingProposal';
  const numberKey = isResearch ? 'researchNumber' : 'proposalNumber';
  const codeKey = isResearch ? 'researchCode' : 'proposalCode';
  const dateKey = isResearch ? 'researchDate' : 'proposalDate';
  const typeKey = isResearch ? 'researchType' : 'proposalType';

  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '',
    date: '',
    title: '',
    type: '',
    objective: '',
    priority: 'medium',
    status: 'draft',
    problemsFound: '',
    correctiveAction: '',
    costBirr: 0,
    note: ''
  });
  const [detailTarget, setDetailTarget] = useState(null);
  const [approvalTarget, setApprovalTarget] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [commentTarget, setCommentTarget] = useState(null);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await service.list({ search: search || undefined });
      if (res.success) setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [search, service]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...(form.code ? { [codeKey]: form.code } : {}),
      ...(form.date ? { [dateKey]: form.date } : {}),
      title: form.title,
      [typeKey]: form.type,
      objective: form.objective,
      priority: form.priority,
      status: form.status,
      ...(form.note.trim() ? { note: form.note.trim() } : {}),
      ...(isResearch
        ? {
            problemsFound: form.problemsFound,
            correctiveAction: form.correctiveAction,
            costBirr: Number(form.costBirr || 0)
          }
        : {})
    };
    if (editing) {
      await service.update(editing._id, payload);
    } else {
      await service.create(payload);
    }
    setModalOpen(false);
    setEditing(null);
    fetchItems();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {isResearch
              ? t('marketing.nav.research', 'Market Research')
              : t('marketing.nav.proposals', 'Marketing Proposals')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isResearch
              ? t('marketing.research.subtitle', 'Market research studies, findings, cost, approval & Evidence')
              : t('marketing.proposals.subtitle', 'Campaign & sponsorship proposals, approval & Evidence')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm({
              code: '',
              date: '',
              title: '',
              type: '',
              objective: '',
              priority: 'medium',
              status: 'draft',
              problemsFound: '',
              correctiveAction: '',
              costBirr: 0,
              note: ''
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>
            {isResearch
              ? t('marketing.research.newBtn', 'New Research')
              : t('marketing.proposals.newBtn', 'New Proposal')}
          </span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.research.searchPlaceholder', 'Search by number, code, title, or objective...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.research.codeCol', 'Code #')}</th>
                <th className="py-3 px-4">{t('marketing.research.titleCol', 'Title')}</th>
                <th className="py-3 px-4">{t('marketing.research.typeCol', 'Type')}</th>
                {isResearch && <th className="py-3 px-4">{t('marketing.research.costCol', 'Cost')}</th>}
                <th className="py-3 px-4">{t('marketing.common.priority', 'Priority')}</th>
                <th className="py-3 px-4">{t('marketing.common.approval', 'Approval')}</th>
                <th className="py-3 px-4">{t('marketing.common.status', 'Status')}</th>
                <th className="py-3 px-4">{t('marketing.common.createdBy', 'Created By')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={isResearch ? 9 : 8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={isResearch ? 9 : 8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {item[numberKey]}
                      <div className="text-[10px] text-slate-400">
                        {formatDate(item[dateKey] || item.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 max-w-[220px] truncate">
                      {item.title}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {item[typeKey] || '—'}
                    </td>
                    {isResearch && (
                      <td className="py-3 px-4 font-semibold">{formatBirr(item.costBirr)}</td>
                    )}
                    <td className="py-3 px-4">
                      <StatusBadge value={item.priority} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.approvalStatus} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.status} />
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {formatEmpName(item.createdBy)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await service.get(item._id);
                            if (res.success) setDetailTarget(res.data);
                          }}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setApprovalTarget(item)}
                          title="Approval"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-500 cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4" />
                        </button>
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
                            const res = await service.get(item._id);
                            if (res.success) setCommentTarget(res.data);
                          }}
                          title="Comments"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setForm({
                              code: item[codeKey] || '',
                              date: item[dateKey] ? item[dateKey].slice(0, 10) : '',
                              title: item.title || '',
                              type: item[typeKey] || '',
                              objective: item.objective || '',
                              priority: item.priority || 'medium',
                              status: item.status || 'draft',
                              problemsFound: item.problemsFound || '',
                              correctiveAction: item.correctiveAction || '',
                              costBirr: item.costBirr ?? 0,
                              note: ''
                            });
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {isLead && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm('Delete this record?')) {
                                await service.remove(item._id);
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
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing
                  ? `Edit ${editing[numberKey]}`
                  : isResearch
                  ? 'New Market Research'
                  : 'New Marketing Proposal'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder={isResearch ? 'Research Code (Optional)' : 'Proposal Code (Optional)'}
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="brand-input"
                />
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="brand-input"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="brand-input"
              />
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder={isResearch ? 'Research Type' : 'Proposal Type'}
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="brand-input"
                />
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="brand-input"
                >
                  {['urgent', 'critical', 'high', 'medium', 'low'].map((pr) => (
                    <option key={pr} value={pr}>
                      {pr}
                    </option>
                  ))}
                </select>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="brand-input"
                >
                  {['draft', 'requested', 'pending', 'approved', 'rejected', 'completed', 'cancelled'].map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    )
                  )}
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Objective"
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                className="brand-input"
              />
              {isResearch && (
                <>
                  <input
                    type="text"
                    placeholder="Problems Found"
                    value={form.problemsFound}
                    onChange={(e) => setForm({ ...form, problemsFound: e.target.value })}
                    className="brand-input"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Corrective Action"
                      value={form.correctiveAction}
                      onChange={(e) => setForm({ ...form, correctiveAction: e.target.value })}
                      className="brand-input"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Cost (ETB)"
                      value={form.costBirr}
                      onChange={(e) => setForm({ ...form, costBirr: e.target.value })}
                      className="brand-input"
                    />
                  </div>
                </>
              )}
              <input
                type="text"
                placeholder="Evidence Note (optional)"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="brand-input"
              />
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
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`${detailTarget?.[numberKey] || ''} • ${detailTarget?.title || ''}`}
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">Approval</span>
                <StatusBadge value={detailTarget.approvalStatus} />
              </div>
              <div>
                <span className="text-slate-400 block">Status</span>
                <StatusBadge value={detailTarget.status} />
              </div>
              <div>
                <span className="text-slate-400 block">Requested By</span>
                <span className="font-bold">{formatEmpName(detailTarget.requestedBy)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Reviewed By</span>
                <span className="font-bold">{formatEmpName(detailTarget.reviewedBy)}</span>
              </div>
            </div>
            <div>
              <span className="text-slate-400 block">Objective</span>
              <p>{detailTarget.objective || '—'}</p>
            </div>
            {isResearch && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-400 block">Problems Found</span>
                  <p>{detailTarget.problemsFound || '—'}</p>
                </div>
                <div>
                  <span className="text-slate-400 block">Corrective Action</span>
                  <p>{detailTarget.correctiveAction || '—'}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </DetailModal>

      <ApprovalActionModal
        isOpen={Boolean(approvalTarget)}
        onClose={() => setApprovalTarget(null)}
        title={`Approval: ${approvalTarget?.[numberKey] || ''}`}
        canDecide={isLead}
        onSubmit={async ({ action, comment }) => {
          await service.approve(approvalTarget._id, { action, comment });
          fetchItems();
        }}
      />

      <EvidenceDrawer
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        entityType={entityType}
        entityId={evidenceTarget?._id}
        entityTitle={evidenceTarget?.[numberKey]}
      />

      <MarketingCommentsDrawer
        isOpen={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        title={`Comments • ${commentTarget?.[numberKey] || ''}`}
        comments={commentTarget?.comments || []}
        onAddComment={async (message) => {
          const res = await service.addComment(commentTarget._id, { message });
          if (res.success) setCommentTarget((p) => ({ ...p, comments: res.comments }));
        }}
        onEditComment={async (cid, message) => {
          await service.editComment(commentTarget._id, cid, { message });
          const refreshed = await service.get(commentTarget._id);
          if (refreshed.success) setCommentTarget(refreshed.data);
        }}
      />
    </div>
  );
}

export function MarketResearchList() {
  return <ResearchProposalPage mode="research" />;
}

export function MarketingProposalList() {
  return <ResearchProposalPage mode="proposal" />;
}
