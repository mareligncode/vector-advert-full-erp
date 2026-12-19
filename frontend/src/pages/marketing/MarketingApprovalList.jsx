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
  formatEmpName
} from './components/MarketingBadges';
import MarketingCommentsDrawer from './components/MarketingCommentsDrawer';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const EMPTY_FORM = {
  planID: '',
  activityID: '',
  planType: 'monthly',
  channelType: 'digital',
  isOutOfPlan: false,
  activityNumber: '',
  taskDetail: '',
  priority: 'medium',
  remark: '',
  note: ''
};

export default function MarketingApprovalList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [plans, setPlans] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detailTarget, setDetailTarget] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [commentTarget, setCommentTarget] = useState(null);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const [aprRes, planRes, actRes] = await Promise.all([
        marketingService.activityApprovals.list({ search: search || undefined }),
        marketingService.plans.list({ limit: 100 }),
        marketingService.activities.list({ limit: 100 })
      ]);
      if (aprRes.success) setItems(aprRes.data || []);
      if (planRes.success) setPlans(planRes.data || []);
      if (actRes.success) setActivities(actRes.data || []);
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
      planID: form.planID || undefined,
      activityID: form.activityID || undefined,
      ...(form.note.trim() ? { note: form.note.trim() } : {})
    };
    if (editing) {
      await marketingService.activityApprovals.update(editing._id, payload);
    } else {
      await marketingService.activityApprovals.create(payload);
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
            {t('marketing.nav.approvals', 'Activity Approval Requests')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.approvals.subtitle', 'Marketing Staff requests reviewed by Marketing Head / COO with history, comments & Evidence')}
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
          <span>{t('marketing.approvals.newBtn', 'New Approval Request')}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.approvals.searchPlaceholder', 'Search request number or task detail...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.approvals.requestCol', 'Request #')}</th>
                <th className="py-3 px-4">{t('marketing.common.channel', 'Channel')}</th>
                <th className="py-3 px-4">{t('marketing.activities.taskDetailCol', 'Task Detail')}</th>
                <th className="py-3 px-4">{t('marketing.common.priority', 'Priority')}</th>
                <th className="py-3 px-4">{t('marketing.common.approval', 'Approval')}</th>
                <th className="py-3 px-4">{t('marketing.common.requestedBy', 'Requested By')}</th>
                <th className="py-3 px-4">{t('marketing.common.reviewedBy', 'Reviewed By')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {item.approvalRequestNumber}
                      <div className="text-[10px] text-slate-400">{formatDate(item.requestedAt)}</div>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">
                      {item.channelType || '—'} • {item.planType || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-[220px] truncate">
                      {item.taskDetail || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.priority} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.approvalStatus} />
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {formatEmpName(item.requestedBy)}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {formatEmpName(item.reviewedBy)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.activityApprovals.get(item._id);
                            if (res.success) setDetailTarget(res.data);
                          }}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewTarget(item)}
                          title="Review / Resubmit"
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
                            const res = await marketingService.activityApprovals.get(item._id);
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
                              planID: item.planID?._id || item.planID || '',
                              activityID: item.activityID?._id || item.activityID || '',
                              planType: item.planType || 'monthly',
                              channelType: item.channelType || 'digital',
                              isOutOfPlan: Boolean(item.isOutOfPlan),
                              activityNumber: item.activityNumber || '',
                              taskDetail: item.taskDetail || '',
                              priority: item.priority || 'medium',
                              remark: item.remark || '',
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
                              if (window.confirm('Delete approval request?')) {
                                await marketingService.activityApprovals.remove(item._id);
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
                {editing ? `Edit ${editing.approvalRequestNumber}` : 'New Activity Approval Request'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.approvals.linkedPlan', 'Linked Plan (Optional)')}
                  </label>
                  <select
                    value={form.planID}
                    onChange={(e) => setForm({ ...form, planID: e.target.value })}
                    className="brand-input"
                  >
                    <option value="">None</option>
                    {plans.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.planNumber}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.approvals.linkedActivity', 'Linked Activity (Optional)')}
                  </label>
                  <select
                    value={form.activityID}
                    onChange={(e) => {
                      const act = activities.find((a) => a._id === e.target.value);
                      setForm({
                        ...form,
                        activityID: e.target.value,
                        activityNumber: act?.activityNumber || form.activityNumber,
                        taskDetail: act?.taskDetail || form.taskDetail
                      });
                    }}
                    className="brand-input"
                  >
                    <option value="">None</option>
                    {activities.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.activityNumber}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.approvals.channelType', 'Channel Type')}
                  </label>
                  <select
                    value={form.channelType}
                    onChange={(e) => setForm({ ...form, channelType: e.target.value })}
                    className="brand-input"
                  >
                    <option value="digital">Digital</option>
                    <option value="physical">Physical</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.approvals.periodType', 'Period Type')}
                  </label>
                  <select
                    value={form.planType}
                    onChange={(e) => setForm({ ...form, planType: e.target.value })}
                    className="brand-input"
                  >
                    {['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'].map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.priority', 'Priority')}
                  </label>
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
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.approvals.activityNumber', 'Activity Number')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ACT-001"
                    value={form.activityNumber}
                    onChange={(e) => setForm({ ...form, activityNumber: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 py-2">
                  <input
                    type="checkbox"
                    checked={form.isOutOfPlan}
                    onChange={(e) => setForm({ ...form, isOutOfPlan: e.target.checked })}
                  />
                  {t('marketing.approvals.outOfPlan', 'Out of Plan')}
                </label>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t('marketing.approvals.taskDetail', 'Task Detail *')}
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the task requiring approval"
                  value={form.taskDetail}
                  onChange={(e) => setForm({ ...form, taskDetail: e.target.value })}
                  className="brand-input"
                />
              </div>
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
                  Save Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`Approval Request • ${detailTarget?.approvalRequestNumber || ''}`}
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">Status</span>
                <StatusBadge value={detailTarget.approvalStatus} />
              </div>
              <div>
                <span className="text-slate-400 block">Requested By</span>
                <span className="font-bold">{formatEmpName(detailTarget.requestedBy)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Reviewed By</span>
                <span className="font-bold">{formatEmpName(detailTarget.reviewedBy)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Reviewed At</span>
                <span className="font-bold">{formatDate(detailTarget.reviewedAt)}</span>
              </div>
            </div>
            <div>
              <span className="text-slate-400 block">Task Detail</span>
              <p className="mt-0.5">{detailTarget.taskDetail}</p>
            </div>
            <div>
              <h4 className="font-extrabold mb-1.5">Approval History</h4>
              <ApprovalHistoryList history={detailTarget.approvalHistory} />
            </div>
          </div>
        )}
      </DetailModal>

      <ApprovalActionModal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={`Review ${reviewTarget?.approvalRequestNumber || ''}`}
        canDecide={isLead}
        onSubmit={async ({ action, comment }) => {
          await marketingService.activityApprovals.review(reviewTarget._id, { action, comment });
          fetchItems();
        }}
      />

      <EvidenceDrawer
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        entityType="MarketingActivityApprovalRequest"
        entityId={evidenceTarget?._id}
        entityTitle={evidenceTarget?.approvalRequestNumber}
      />

      <MarketingCommentsDrawer
        isOpen={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        title={`Approval Discussion • ${commentTarget?.approvalRequestNumber || ''}`}
        comments={commentTarget?.comments || []}
        onAddComment={async (message) => {
          const res = await marketingService.activityApprovals.addComment(commentTarget._id, {
            message
          });
          if (res.success) setCommentTarget((p) => ({ ...p, comments: res.comments }));
        }}
        onEditComment={async (cid, message) => {
          await marketingService.activityApprovals.editComment(commentTarget._id, cid, { message });
          const refreshed = await marketingService.activityApprovals.get(commentTarget._id);
          if (refreshed.success) setCommentTarget(refreshed.data);
        }}
      />
    </div>
  );
}
