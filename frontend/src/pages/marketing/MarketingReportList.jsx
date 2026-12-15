import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Paperclip, MessageSquare, Trash2, Edit2, Eye, X } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import {
  StatusBadge,
  DetailModal,
  formatDate,
  formatBirr,
  formatEmpName
} from './components/MarketingBadges';
import MarketingCommentsDrawer from './components/MarketingCommentsDrawer';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const EMPTY_FORM = {
  reportCode: '',
  planID: '',
  activityID: '',
  planType: 'monthly',
  channelType: 'digital',
  isOutOfPlan: false,
  mainActivityNumber: '',
  reportDate: '',
  periodStart: '',
  periodEnd: '',
  locationAddress: '',
  timeSpentHours: 0,
  costBirr: 0,
  taskDescription: '',
  challengesProblems: '',
  correctiveAction: '',
  remark: '',
  managementComments: '',
  note: '',
  status: 'submitted',
  kpi: [{ measurementUnit: '', targetNumber: 0, achievedPercentage: 0, amountBirr: 0 }]
};

export default function MarketingReportList() {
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
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [commentTarget, setCommentTarget] = useState(null);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const [rptRes, planRes, actRes] = await Promise.all([
        marketingService.reports.list({ search: search || undefined }),
        marketingService.plans.list({ limit: 100 }),
        marketingService.activities.list({ limit: 100 })
      ]);
      if (rptRes.success) setItems(rptRes.data || []);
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
      reportCode: form.reportCode || undefined,
      planID: form.planID || undefined,
      activityID: form.activityID || undefined,
      mainActivityNumber: form.mainActivityNumber ? Number(form.mainActivityNumber) : undefined,
      reportDate: form.reportDate || undefined,
      periodStart: form.periodStart || undefined,
      periodEnd: form.periodEnd || undefined,
      timeSpentHours: Number(form.timeSpentHours || 0),
      costBirr: Number(form.costBirr || 0),
      kpi: (form.kpi || [])
        .filter((k) => k.measurementUnit.trim())
        .map((k) => ({
          measurementUnit: k.measurementUnit,
          targetNumber: Number(k.targetNumber || 0),
          achievedPercentage: Number(k.achievedPercentage || 0),
          amountBirr: Number(k.amountBirr || 0)
        })),
      ...(form.note.trim() ? { note: form.note.trim() } : {})
    };
    if (editing) {
      await marketingService.reports.update(editing._id, payload);
    } else {
      await marketingService.reports.create(payload);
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
            {t('marketing.nav.reports', 'Activity Reports')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.reports.subtitle', 'Execution reports, period dates, KPIs, hours, cost (ETB) & Evidence attachments')}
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
          <span>{t('marketing.reports.newBtn', 'New Activity Report')}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.reports.searchPlaceholder', 'Search report number, location, or description...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.reports.reportCol', 'Report #')}</th>
                <th className="py-3 px-4">{t('marketing.common.channel', 'Channel')}</th>
                <th className="py-3 px-4">{t('marketing.reports.descriptionCol', 'Description')}</th>
                <th className="py-3 px-4">{t('marketing.reports.hoursCol', 'Hours')}</th>
                <th className="py-3 px-4">{t('marketing.reports.costCol', 'Cost')}</th>
                <th className="py-3 px-4">{t('marketing.common.status', 'Status')}</th>
                <th className="py-3 px-4">{t('marketing.common.createdBy', 'Created By')}</th>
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
                      {item.reportNumber}
                      <div className="text-[10px] text-slate-400">{formatDate(item.reportDate)}</div>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">
                      {item.channelType || '—'} • {item.planType || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-[220px] truncate">
                      {item.taskDescription || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {item.timeSpentHours || 0}h
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {formatBirr(item.costBirr)}
                    </td>
                    <td className="py-3 px-4">
                      {isLead ? (
                        <select
                          value={item.status}
                          onChange={async (e) => {
                            await marketingService.reports.updateStatus(item._id, {
                              status: e.target.value
                            });
                            fetchItems();
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
                        >
                          {['started', 'in_progress', 'completed', 'submitted', 'reviewed'].map((s) => (
                            <option key={s} value={s}>
                              {s.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge value={item.status} />
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {formatEmpName(item.createdBy)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.reports.get(item._id);
                            if (res.success) setDetailTarget(res.data);
                          }}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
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
                            const res = await marketingService.reports.get(item._id);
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
                              reportCode: item.reportCode || '',
                              planID: item.planID?._id || item.planID || '',
                              activityID: item.activityID?._id || item.activityID || '',
                              planType: item.planType || 'monthly',
                              channelType: item.channelType || 'digital',
                              isOutOfPlan: Boolean(item.isOutOfPlan),
                              mainActivityNumber: item.mainActivityNumber ?? '',
                              reportDate: item.reportDate ? item.reportDate.slice(0, 10) : '',
                              periodStart: item.periodStart ? item.periodStart.slice(0, 10) : '',
                              periodEnd: item.periodEnd ? item.periodEnd.slice(0, 10) : '',
                              locationAddress: item.locationAddress || '',
                              timeSpentHours: item.timeSpentHours ?? 0,
                              costBirr: item.costBirr ?? 0,
                              taskDescription: item.taskDescription || '',
                              challengesProblems: item.challengesProblems || '',
                              correctiveAction: item.correctiveAction || '',
                              remark: item.remark || '',
                              managementComments: item.managementComments || '',
                              note: '',
                              status: item.status || 'submitted',
                              kpi:
                                item.kpi?.length > 0
                                  ? item.kpi
                                  : [{ measurementUnit: '', targetNumber: 0, achievedPercentage: 0, amountBirr: 0 }]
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
                              if (window.confirm('Delete report?')) {
                                await marketingService.reports.remove(item._id);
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
                {editing ? `Edit ${editing.reportNumber}` : 'New Activity Report'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={form.planID}
                  onChange={(e) => setForm({ ...form, planID: e.target.value })}
                  className="brand-input"
                >
                  <option value="">Linked Plan (Optional)</option>
                  {plans.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.planNumber}
                    </option>
                  ))}
                </select>
                <select
                  value={form.activityID}
                  onChange={(e) => setForm({ ...form, activityID: e.target.value })}
                  className="brand-input"
                >
                  <option value="">Linked Activity (Optional)</option>
                  {activities.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.activityNumber}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Report Code (Optional)"
                  value={form.reportCode}
                  onChange={(e) => setForm({ ...form, reportCode: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <select
                  value={form.channelType}
                  onChange={(e) => setForm({ ...form, channelType: e.target.value })}
                  className="brand-input"
                >
                  <option value="digital">Digital</option>
                  <option value="physical">Physical</option>
                </select>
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
                <input
                  type="number"
                  placeholder="Main Activity #"
                  value={form.mainActivityNumber}
                  onChange={(e) => setForm({ ...form, mainActivityNumber: e.target.value })}
                  className="brand-input"
                />
                <label className="flex items-center gap-2 font-bold">
                  <input
                    type="checkbox"
                    checked={form.isOutOfPlan}
                    onChange={(e) => setForm({ ...form, isOutOfPlan: e.target.checked })}
                  />
                  Out of Plan
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="date"
                  title="Report Date"
                  value={form.reportDate}
                  onChange={(e) => setForm({ ...form, reportDate: e.target.value })}
                  className="brand-input"
                />
                <input
                  type="date"
                  title="Period Start"
                  value={form.periodStart}
                  onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
                  className="brand-input"
                />
                <input
                  type="date"
                  title="Period End"
                  value={form.periodEnd}
                  onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Location Address"
                  value={form.locationAddress}
                  onChange={(e) => setForm({ ...form, locationAddress: e.target.value })}
                  className="brand-input"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Time Spent (Hours)"
                  value={form.timeSpentHours}
                  onChange={(e) => setForm({ ...form, timeSpentHours: e.target.value })}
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
              <textarea
                rows={2}
                required
                placeholder="Task Description"
                value={form.taskDescription}
                onChange={(e) => setForm({ ...form, taskDescription: e.target.value })}
                className="brand-input"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Challenges / Problems"
                  value={form.challengesProblems}
                  onChange={(e) => setForm({ ...form, challengesProblems: e.target.value })}
                  className="brand-input"
                />
                <input
                  type="text"
                  placeholder="Corrective Action"
                  value={form.correctiveAction}
                  onChange={(e) => setForm({ ...form, correctiveAction: e.target.value })}
                  className="brand-input"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] space-y-2">
                <div className="flex items-center justify-between font-bold">
                  <span>Report KPIs</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        kpi: [
                          ...p.kpi,
                          { measurementUnit: '', targetNumber: 0, achievedPercentage: 0, amountBirr: 0 }
                        ]
                      }))
                    }
                    className="text-[#00ced1] cursor-pointer"
                  >
                    + Add KPI
                  </button>
                </div>
                {form.kpi.map((k, idx) => (
                  <div key={idx} className="grid grid-cols-4 gap-2">
                    <input
                      type="text"
                      placeholder="Unit"
                      value={k.measurementUnit}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kpi: p.kpi.map((item, i) =>
                            i === idx ? { ...item, measurementUnit: e.target.value } : item
                          )
                        }))
                      }
                      className="brand-input"
                    />
                    <input
                      type="number"
                      placeholder="Target"
                      value={k.targetNumber}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kpi: p.kpi.map((item, i) =>
                            i === idx ? { ...item, targetNumber: e.target.value } : item
                          )
                        }))
                      }
                      className="brand-input"
                    />
                    <input
                      type="number"
                      placeholder="Achieved %"
                      value={k.achievedPercentage}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kpi: p.kpi.map((item, i) =>
                            i === idx ? { ...item, achievedPercentage: e.target.value } : item
                          )
                        }))
                      }
                      className="brand-input"
                    />
                    <input
                      type="number"
                      placeholder="Amount ETB"
                      value={k.amountBirr}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kpi: p.kpi.map((item, i) =>
                            i === idx ? { ...item, amountBirr: e.target.value } : item
                          )
                        }))
                      }
                      className="brand-input"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Remark"
                  value={form.remark}
                  onChange={(e) => setForm({ ...form, remark: e.target.value })}
                  className="brand-input"
                />
                <input
                  type="text"
                  placeholder="Evidence Note (optional)"
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  className="brand-input"
                />
              </div>
              {isLead && (
                <input
                  type="text"
                  placeholder="Management Comments"
                  value={form.managementComments}
                  onChange={(e) => setForm({ ...form, managementComments: e.target.value })}
                  className="brand-input"
                />
              )}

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
                  Save Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`Activity Report • ${detailTarget?.reportNumber || ''}`}
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">Period</span>
                <span className="font-bold">
                  {formatDate(detailTarget.periodStart)} – {formatDate(detailTarget.periodEnd)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Location</span>
                <span className="font-bold">{detailTarget.locationAddress || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Hours / Cost</span>
                <span className="font-bold">
                  {detailTarget.timeSpentHours}h • {formatBirr(detailTarget.costBirr)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Status</span>
                <StatusBadge value={detailTarget.status} />
              </div>
            </div>
            <div>
              <span className="text-slate-400 block">Task Description</span>
              <p>{detailTarget.taskDescription || '—'}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-slate-400 block">Challenges / Problems</span>
                <p>{detailTarget.challengesProblems || '—'}</p>
              </div>
              <div>
                <span className="text-slate-400 block">Corrective Action</span>
                <p>{detailTarget.correctiveAction || '—'}</p>
              </div>
            </div>
            {detailTarget.managementComments && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30">
                <span className="text-amber-700 dark:text-amber-300 font-bold block">
                  Management Comments
                </span>
                <p>{detailTarget.managementComments}</p>
              </div>
            )}
          </div>
        )}
      </DetailModal>

      <EvidenceDrawer
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        entityType="MarketingActivityReport"
        entityId={evidenceTarget?._id}
        entityTitle={evidenceTarget?.reportNumber}
      />

      <MarketingCommentsDrawer
        isOpen={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        title={`Report Comments • ${commentTarget?.reportNumber || ''}`}
        comments={commentTarget?.comments || []}
        onAddComment={async (message) => {
          const res = await marketingService.reports.addComment(commentTarget._id, { message });
          if (res.success) setCommentTarget((p) => ({ ...p, comments: res.comments }));
        }}
        onEditComment={async (cid, message) => {
          await marketingService.reports.editComment(commentTarget._id, cid, { message });
          const refreshed = await marketingService.reports.get(commentTarget._id);
          if (refreshed.success) setCommentTarget(refreshed.data);
        }}
      />
    </div>
  );
}
